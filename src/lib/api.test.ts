import { afterEach, describe, expect, it } from "vitest"

import { getTokenStatus, setToken, tokenExpiresAt } from "./api"

const originalStorage = Object.getOwnPropertyDescriptor(
  globalThis,
  "localStorage",
)

const memory = new Map<string, string>()

function installMemoryStorage() {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,

    value: {
      getItem: (key: string) => memory.get(key) ?? null,

      setItem: (key: string, value: string) => memory.set(key, value),

      removeItem: (key: string) => memory.delete(key),
    },
  })
}

function tokenWithPayload(payload: object) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload))

  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("")

  const encoded = btoa(binary)
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")

  return `header.${encoded}.signature`
}

afterEach(() => {
  memory.clear()

  if (originalStorage)
    Object.defineProperty(globalThis, "localStorage", originalStorage)
  else delete (globalThis as { localStorage?: Storage }).localStorage
})

describe("expiração da sessão", () => {
  it("lê exp em JWT base64url e preserva o token enquanto válido", () => {
    installMemoryStorage()

    const token = tokenWithPayload({
      exp: Math.floor(Date.now() / 1000) + 60,
      name: "João",
    })

    setToken(token)

    expect(tokenExpiresAt(token)).toBeGreaterThan(Date.now())

    expect(getTokenStatus()).toMatchObject({ token, expired: false })
  })

  it("remove o token persistido quando o horário exp já passou", () => {
    installMemoryStorage()

    setToken(tokenWithPayload({ exp: 1 }))

    expect(getTokenStatus()).toMatchObject({
      token: null,
      expiresAt: 1000,
      expired: true,
    })

    expect(memory.size).toBe(0)
  })

  it("deixa tokens sem expiração legível sob controle do servidor", () => {
    expect(tokenExpiresAt("opaque-token")).toBeNull()

    expect(tokenExpiresAt(tokenWithPayload({ sub: "user-1" }))).toBeNull()
  })
})
