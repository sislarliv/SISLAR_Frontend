import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'

const { chromium } = await import(process.env.SISLAR_PLAYWRIGHT ? pathToFileURL(process.env.SISLAR_PLAYWRIGHT).href : 'playwright')
const frontend = process.env.SISLAR_FRONTEND_URL ?? 'http://127.0.0.1:8443'
const backend = process.env.SISLAR_API_URL ?? 'http://localhost:3333'
const password = process.env.SISLAR_TEST_PASSWORD
assert(password, 'Informe SISLAR_TEST_PASSWORD com a senha da carga local descartável.')
assert(['localhost', '127.0.0.1'].includes(new URL(backend).hostname), 'A verificação grava somente na API local.')
assert(['localhost', '127.0.0.1'].includes(new URL(frontend).hostname), 'Use um frontend local conectado à API local.')

const browser = await chromium.launch({ channel: process.env.SISLAR_BROWSER_CHANNEL || undefined })
const tokens = new WeakMap()
const unique = Date.now().toString(36)
const wall = (date) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(date).replace(' ', 'T')
const now = new Date()
const at = (minutes) => wall(new Date(+now + minutes * 60_000))
const day = (offset) => wall(new Date(+now + offset * 86_400_000)).slice(0, 10)
const today = day(0)

async function login(account) {
  const context = await browser.newContext({ timezoneId: 'Asia/Tokyo' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.setDefaultTimeout(12_000)
  // A página de teste só pode enviar credenciais ao servidor local indicado.
  await page.route('**/api/**', (route) => new URL(route.request().url()).origin === new URL(backend).origin ? route.continue() : route.abort())
  await page.goto(`${frontend}/login`, { waitUntil: 'domcontentloaded' })
  try {
    await page.getByLabel(/e-mail/i).fill(`${account}@lardoirmaovelho.example`)
  } catch (error) {
    throw new Error(`A tela de login não carregou em ${new URL(page.url()).pathname}. ${errors.join(' ')}`, { cause: error })
  }
  await page.getByLabel('Senha', { exact: true }).fill(password)
  await Promise.all([
    page.waitForResponse((response) => response.url() === `${backend}/api/auth/eu` && response.ok()),
    page.getByRole('button', { name: 'Entrar', exact: true }).click(),
  ])
  await page.getByRole('button', { name: /notificações/i }).waitFor()
  tokens.set(page, await page.evaluate(() => localStorage.getItem('sislar.token')))
  return page
}

async function call(page, path, data) {
  const token = tokens.get(page)
  const response = await page.request.fetch(`${backend}/api${path}`, {
    method: data ? 'POST' : 'GET', data, headers: { Authorization: `Bearer ${token}` },
  })
  assert(response.ok(), `${data ? 'POST' : 'GET'} ${path} retornou ${response.status()}`)
  return response.json()
}

async function show(page, path, title) {
  await page.goto(frontend + path, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: title, exact: true }).waitFor()
}

function form(page, title) {
  return page.locator('form').filter({ has: page.getByRole('heading', { name: title, exact: true }) })
}

async function submit(page, scope, name, method, path, expected) {
  const response = page.waitForResponse((r) => new URL(r.url()).pathname === `/api${path}` && r.request().method() === method)
  await scope.getByRole('button', { name, exact: true }).click()
  const result = await response
  assert.equal(result.status(), expected, `${method} ${path}`)
  return result.json()
}

async function choose(scope, key, value) {
  await scope.locator(`select[name="${key}"]`).selectOption(value)
}

async function fill(scope, key, value) {
  await scope.locator(`[name="${key}"]`).fill(value)
}

async function run(name, body) {
  try {
    await body()
    console.log(`OK ${name}`)
  } catch (error) {
    process.exitCode = 1
    console.error(`FALHOU ${name}\n${error.message}`)
  }
}

try {
  const admin = await login('marta.lima')
  const reception = await login('aline.barros')
  const volunteer = await login('helena.duarte')
  const physicians = (await call(admin, '/colaboradores?limit=100')).data
  const doctor = physicians.find((worker) => worker.usuario?.id === 's05')
  const physicalTherapist = await call(admin, '/colaboradores', { nome: `Fisioterapeuta de teste ${unique}`, vinculo: 'externo' })
  const volunteerWorker = physicians.find((worker) => worker.usuario?.id === 's11')
  const types = (await call(admin, '/tipos-atendimento?ativo=true&limit=100')).data
  const exclusivePhysicalType = await call(admin, '/tipos-atendimento', {
    nome: `Fisioterapia de teste ${unique}`, categoria: 'fisioterapia', duracaoPadraoMin: 30,
    permiteSobreposicao: false, toleranciaRealizacaoMin: 60,
  })
  const appointmentType = (category) => {
    if (category === 'fisioterapia') return exclusivePhysicalType.id
    const type = types.find((item) => item.categoria === category)
    assert(type, `A carga local deve conter o tipo ${category}`)
    return type.id
  }
  const residents = (await call(admin, '/idosos?active=true&limit=100')).data
  assert(residents.length >= 3)
  const dentalFollowups = (await call(admin, '/odontologia/acompanhamentos?limit=100')).data
  const activePlans = (await call(admin, '/fisioterapia/planos?situacao=ativo&limit=100')).data
  const resident = residents[0]
  const dentalResident = residents.findLast((item) => !dentalFollowups.some((row) => row.idoso.id === item.id && ['em_acompanhamento', 'em_tratamento'].includes(row.situacao)))
  const physicalResident = residents.findLast((item) => !activePlans.some((row) => row.idoso.id === item.id))
  assert(dentalResident && physicalResident, 'Use uma carga de demonstração com residentes livres para novos planos.')
  let appointment
  let worker
  let task
  let plan

  async function createAppointment({ person = resident.id, category = 'consulta_medica', workerId = doctor.id, minutes = 10, planId, conflict = false } = {}) {
    await show(admin, '/agenda', 'Agenda geral')
    await admin.getByText('Novo agendamento', { exact: true }).click()
    const scope = form(admin, 'Dados do agendamento')
    await choose(scope, 'idosoId', person)
    await choose(scope, 'tipoId', appointmentType(category))
    await choose(scope, 'profissionalId', workerId)
    await fill(scope, 'inicio', at(minutes))
    await fill(scope, 'local', `Sala ${unique}`)
    await fill(scope, 'observacoes', `Texto sintético ${unique}`)
    if (planId) await choose(scope, 'planoFisioterapiaId', planId)
    if (conflict) {
      const result = await submit(admin, scope, 'Salvar', 'POST', '/agendamentos', 409)
      assert(result.error.details.conflitos.length)
      assert.equal(await scope.locator('[name="local"]').inputValue(), `Sala ${unique}`)
      assert.equal(await scope.locator('[name="inicio"]').inputValue(), at(minutes))
      await scope.getByText('Conflitos', { exact: true }).waitFor()
      await fill(scope, 'inicio', at(minutes + 180))
      return submit(admin, scope, 'Salvar', 'POST', '/agendamentos', 201)
    }
    return submit(admin, scope, 'Salvar', 'POST', '/agendamentos', 201)
  }

  await run('sessão, agenda pessoal e acesso clínico negado', async () => {
    await show(volunteer, '/agenda', 'Minha agenda')
    assert(await volunteer.getByRole('link', { name: 'Agenda geral' }).count() === 0)
    const personal = await call(volunteer, '/me/agenda')
    assert.equal(personal.colaborador.id, volunteerWorker.id)
    await reception.goto(frontend + '/medicina/odontologia', { waitUntil: 'domcontentloaded' })
    await reception.getByRole('heading', { name: 'Acesso não autorizado' }).waitFor()
    const expired = await login('joana.rocha')
    await expired.evaluate(() => localStorage.setItem('sislar.token', 'expirado'))
    await expired.goto(frontend + '/agenda', { waitUntil: 'domcontentloaded' })
    await expired.waitForURL('**/sessao-expirada')
    await expired.context().close()
  })

  await run('agenda, concorrência de horário, reagendamento e histórico', async () => {
    appointment = await createAppointment()
    assert.equal(wall(new Date(appointment.inicio)), at(10))
    const duplicate = await createAppointment({ conflict: true })
    await show(admin, `/agenda/${duplicate.id}`, 'Detalhe do agendamento')
    const reschedule = form(admin, 'Reagendar')
    await fill(reschedule, 'inicio', at(240))
    await fill(reschedule, 'motivo', 'Ajuste de horário de teste')
    const preview = await submit(admin, reschedule, 'Verificar conflitos', 'POST', '/agendamentos/verificar-conflitos', 200)
    assert.equal(preview.temConflito, false)
    await submit(admin, reschedule, 'Reagendar', 'POST', `/agendamentos/${duplicate.id}/reagendar`, 200)
    const cancel = form(admin, 'Cancelar atendimento')
    await fill(cancel, 'motivo', 'Cancelamento de teste')
    await submit(admin, cancel, 'Cancelar agendamento', 'POST', `/agendamentos/${duplicate.id}/cancelar`, 200)
    await admin.reload()
    await admin.getByText('Cancelamento de teste', { exact: true }).first().waitFor()
    await show(reception, `/agenda/${appointment.id}`, 'Detalhe do agendamento')
    await reception.getByRole('heading', { name: appointment.tipo.nome, exact: true }).waitFor()
    assert.equal(await reception.getByText(`Texto sintético ${unique}`, { exact: true }).count(), 0)
    assert.equal((await call(reception, `/agendamentos/${appointment.id}`)).observacoes, null)
  })

  await run('colaborador, escala noturna, conflito, lacunas e saída no dia seguinte', async () => {
    await show(admin, '/equipe', 'Colaboradores')
    const create = form(admin, 'Dados do colaborador')
    await fill(create, 'nome', `Colaborador teste ${unique}`)
    await fill(create, 'email', `equipe-${unique}@example.test`)
    worker = await submit(admin, create, 'Salvar', 'POST', '/colaboradores', 201)
    await show(reception, `/equipe/colaboradores/${worker.id}`, worker.nome)
    await reception.getByText(/contatos restritos/i).waitFor()
    assert.equal((await call(reception, `/colaboradores/${worker.id}`)).email, null)

    await show(admin, '/equipe/escalas', 'Escalas')
    const shift = form(admin, 'Horário local. Um término anterior ao início fica no dia seguinte.')
    await choose(shift, 'colaboradorId', worker.id)
    await fill(shift, 'data', day(-1))
    await fill(shift, 'local', `Unidade ${unique}`)
    await fill(shift, 'horaInicio', '19:00')
    await fill(shift, 'horaFim', '07:00')
    const saved = await submit(admin, shift, 'Salvar', 'POST', '/escalas', 201)
    assert.equal(saved.cruzaMeiaNoite, true)
    await submit(admin, shift, 'Salvar', 'POST', '/escalas', 409)
    await admin.getByRole('heading', { name: 'Lacunas na cobertura' }).waitFor()
    await call(admin, `/escalas/lacunas?inicio=${day(-1)}&fim=${today}`)
    await show(admin, `/equipe/escalas/${saved.id}`, 'Detalhe do plantão')
    const presence = form(admin, 'Registrar presença ou ausência')
    await fill(presence, 'horaEntrada', '19:05')
    const present = await submit(admin, presence, 'Salvar', 'POST', '/presencas', 201)
    await show(admin, '/equipe/presenca', 'Presenças')
    const entry = admin.locator('li').filter({ hasText: worker.nome }).filter({ has: admin.getByRole('heading', { name: 'Registrar saída' }) })
    await fill(entry, 'horaSaida', '07:05')
    const exit = await submit(admin, entry, 'Registrar saída', 'PATCH', `/presencas/${present.id}/saida`, 200)
    assert.equal(exit.saidaNoDiaSeguinte, true)
    await admin.reload()
    await admin.getByText('07:05', { exact: true }).first().waitFor()
  })

  await run('consulta realizada, rascunho, publicação e adendo', async () => {
    assert(appointment, 'O cenário de agenda deve criar a consulta.')
    await show(admin, `/agenda/${appointment.id}`, 'Detalhe do agendamento')
    const action = form(admin, 'Registrar realização')
    await choose(action, 'status', 'realizado')
    await submit(admin, action, 'Registrar realização', 'POST', `/agendamentos/${appointment.id}/realizacao`, 200)
    await show(admin, `/medicina/consultas/${appointment.id}`, 'Registro clínico')
    const draft = form(admin, 'Rascunho da consulta')
    await fill(draft, 'resumo', `Resumo sintético de teste ${unique}`)
    const record = await submit(admin, draft, 'Salvar rascunho', 'POST', `/agendamentos/${appointment.id}/registro-clinico`, 201)
    await admin.reload()
    await admin.getByText(`Resumo sintético de teste ${unique}`, { exact: true }).first().waitFor()
    const finished = await submit(admin, form(admin, 'Encerrar edição'), 'Finalizar registro', 'POST', `/registros-clinicos/${record.id}/finalizar`, 200)
    assert.equal(finished.status, 'finalizado')
    assert(finished.publicacao.status)
    const addendum = form(admin, 'Adicionar adendo')
    await fill(addendum, 'resumo', `Adendo sintético de teste ${unique}`)
    const amended = await submit(admin, addendum, 'Salvar adendo', 'POST', `/registros-clinicos/${record.id}/adendos`, 201)
    assert(amended.adendos.length)
    await admin.reload()
    await admin.getByText(`Adendo sintético de teste ${unique}`, { exact: true }).first().waitFor()
  })

  await run('acompanhamento odontológico, pendências e tratamento externo', async () => {
    await show(admin, '/medicina/odontologia', 'Odontologia')
    const followup = form(admin, 'Plano odontológico')
    await choose(followup, 'idosoId', dentalResident.id)
    await fill(followup, 'plano', `Acompanhamento sintético de teste ${unique}`)
    const saved = await submit(admin, followup, 'Salvar', 'POST', '/odontologia/acompanhamentos', 201)
    await show(admin, `/medicina/odontologia/idoso/${saved.id}`, `Acompanhamento · ${dentalResident.name}`)
    await call(admin, '/odontologia/pendencias')
    await show(admin, '/medicina/tratamentos-externos', 'Tratamentos externos')
    const external = form(admin, 'Registrar tratamento externo')
    await choose(external, 'idosoId', dentalResident.id)
    await fill(external, 'tipo', `Tratamento teste ${unique}`)
    await fill(external, 'localExterno', 'Instituição de teste')
    const treatment = await submit(admin, external, 'Salvar', 'POST', '/tratamentos-externos', 201)
    await show(admin, `/medicina/tratamentos-externos/${treatment.id}`, 'Detalhe do tratamento externo')
  })

  await run('fisioterapia, lote atômico, execução, correção e evolução', async () => {
    await show(admin, '/fisioterapia/novo', 'Novo plano de fisioterapia')
    const create = form(admin, 'Cadastrar plano')
    await choose(create, 'idosoId', physicalResident.id)
    await choose(create, 'responsavelId', physicalTherapist.id)
    await fill(create, 'objetivo', `Objetivo sintético de teste ${unique}`)
    plan = await submit(admin, create, 'Salvar', 'POST', '/fisioterapia/planos', 201)
    const detail = `/fisioterapia/${plan.id}`
    await show(admin, detail, `Plano · ${physicalResident.name}`)
    const activity = form(admin, 'Nova atividade')
    await fill(activity, 'descricao', `Atividade de teste ${unique}`)
    const saved = await submit(admin, activity, 'Salvar', 'POST', `/fisioterapia/planos/${plan.id}/atividades`, 201)
    const week = form(admin, 'Programar semana')
    await fill(week, 'semana', day(28))
    await choose(week, 'tipoId', appointmentType('fisioterapia'))
    await fill(week, 'sessoes.0.hora', '11:23')
    const batchPath = `/fisioterapia/planos/${plan.id}/programar-semana`
    const programmed = await submit(admin, week, 'Programar semana', 'POST', batchPath, 201)
    await week.getByRole('button', { name: 'Adicionar linha' }).click()
    await fill(week, 'sessoes.0.diaSemana', '2')
    await fill(week, 'sessoes.0.hora', '15:10')
    await fill(week, 'sessoes.1.diaSemana', '1')
    await fill(week, 'sessoes.1.hora', '11:23')
    await submit(admin, week, 'Programar semana', 'POST', batchPath, 409)
    assert.equal(await week.locator('[name="sessoes.0.hora"]').inputValue(), '15:10')
    assert.equal(await week.locator('[name="sessoes.1.hora"]').inputValue(), '11:23')
    const unchanged = await call(admin, `/fisioterapia/rotina-semanal?semana=${day(28)}`)
    assert.deepEqual(unchanged.sessoes.filter((row) => row.planoFisioterapiaId === plan.id).map((row) => row.id), programmed.sessoes.map((row) => row.id))
    const session = await createAppointment({ person: physicalResident.id, category: 'fisioterapia', workerId: physicalTherapist.id, minutes: 6, planId: plan.id })
    await show(admin, detail, `Plano · ${physicalResident.name}`)
    await admin.locator('summary').filter({ hasText: `Atividade de teste ${unique}` }).click()
    const execution = form(admin, 'Registrar execução')
    await choose(execution, 'agendamentoId', session.id)
    await choose(execution, 'status', 'realizada')
    const executed = await submit(admin, execution, 'Registrar execução', 'POST', `/fisioterapia/atividades/${saved.id}/execucoes`, 201)
    const evolution = form(admin, 'Registrar evolução')
    await fill(evolution, 'texto', `Evolução sintética de teste ${unique}`)
    await choose(evolution, 'agendamentoId', session.id)
    await submit(admin, evolution, 'Salvar', 'POST', `/fisioterapia/planos/${plan.id}/evolucoes`, 201)
    await show(admin, `/fisioterapia/execucoes/${executed.id}`, 'Execução de fisioterapia')
    const correction = form(admin, 'Corrigir execução')
    await choose(correction, 'status', 'parcial')
    await fill(correction, 'motivo', 'Correção sintética de teste')
    await submit(admin, correction, 'Salvar', 'POST', `/fisioterapia/execucoes/${executed.id}/corrigir`, 200)
    await show(admin, detail, `Plano · ${physicalResident.name}`)
    await admin.getByText(`Evolução sintética de teste ${unique}`, { exact: true }).first().waitFor()
  })

  await run('tarefas, responsável, reabertura e notificações persistidas', async () => {
    await show(admin, '/equipe/tarefas/nova', 'Nova tarefa')
    const create = form(admin, 'Cadastro')
    await fill(create, 'titulo', `Tarefa de teste ${unique}`)
    await choose(create, 'responsavelId', volunteerWorker.id)
    await fill(create, 'prazo', at(-60))
    task = await submit(admin, create, 'Salvar', 'POST', '/tarefas', 201)
    assert.equal(task.atrasada, true)
    const detail = `/equipe/tarefas/${task.id}`
    const notificationLink = `/tarefas/${task.id}`
    let delivered
    const end = Date.now() + 70_000
    do {
      delivered = (await call(volunteer, '/notificacoes')).data.filter((item) => item.link === notificationLink)
      if (delivered.length) break
      await delay(1000)
    } while (Date.now() < end)
    assert.equal(delivered.length, 1, 'O job deve entregar um alerta ao responsável.')
    await show(volunteer, '/agenda/lembretes', 'Lembretes e alertas')
    const read = volunteer.waitForResponse((r) => r.url().endsWith(`/notificacoes/${delivered[0].id}/ler`) && r.ok())
    await volunteer.locator(`a[href="${detail}"]`).click()
    await read
    await show(volunteer, '/equipe/tarefas/minhas', 'Minhas tarefas')
    await volunteer.getByRole('link', { name: new RegExp(task.titulo) }).waitFor()
    await show(volunteer, detail, task.titulo)
    const update = form(volunteer, 'Situação da tarefa')
    await choose(update, 'status', 'concluida')
    await submit(volunteer, update, 'Salvar', 'PATCH', `/tarefas/${task.id}/status`, 200)
    await show(admin, detail, task.titulo)
    const reopen = form(admin, 'Reabertura administrativa')
    await fill(reopen, 'motivo', `Motivo de teste ${unique}`)
    await submit(admin, reopen, 'Reabrir tarefa', 'POST', `/tarefas/${task.id}/reabrir`, 200)
    await admin.reload()
    await admin.getByText(`Motivo de teste ${unique}`, { exact: true }).first().waitFor()
    const notifications = (await call(volunteer, '/notificacoes')).data.filter((item) => item.link === notificationLink)
    assert.equal(notifications.length, 1)
    assert.equal(notifications[0].read, true)
  })

  await run('indicadores e relatórios com limite de período e conteúdo explícito', async () => {
    await show(admin, '/modulos/dashboard', 'Dashboard e Indicadores')
    for (const kind of ['atendimentos', 'tarefas', 'equipe']) await call(admin, `/indicadores/${kind}`)
    await show(admin, '/medicina/relatorio', 'Consultas e tratamentos')
    const filters = admin.locator('form')
    await fill(filters, 'inicio', '2020-01-01')
    await fill(filters, 'fim', today)
    const rejected = admin.waitForResponse((r) => r.url().includes('/relatorios/consultas-tratamentos?') && r.status() === 422)
    await filters.getByRole('button', { name: 'Aplicar filtros' }).click()
    await rejected
    await admin.getByRole('alert').getByText(/12 meses/i).waitFor()
    const result = await call(admin, '/relatorios/consultas-tratamentos?limit=1')
    assert.equal(result.filtros.incluirConteudo, false)
    assert.equal(result.meta.limit, 1)
    await show(admin, '/fisioterapia/relatorio', 'Relatório de evolução')
    await call(admin, '/fisioterapia/relatorios/evolucao')
  })
} finally {
  await browser.close()
}
