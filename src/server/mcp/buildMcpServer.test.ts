import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/server"
import { expect, test, vi } from "vitest"
import { buildMcpServer } from "@/src/server/mcp/buildMcpServer"
import { listProjectsForMcp } from "@/src/server/mcp/queries/listProjectsForMcp.server"

vi.mock("@/src/server/db.server", () => ({ default: {} }))
vi.mock("@/src/server/mcp/queries/listProjectsForMcp.server", () => ({
  listProjectsForMcp: vi.fn(),
}))

type McpAnswer = { result: { tools: { name: string }[]; isError?: boolean; content: unknown } }

async function askMcpServer(method: string, params = {}) {
  const url = "http://127.0.0.1:4000/mcp"
  const server = buildMcpServer({
    auth: { tokenId: "test", createdById: 1 },
    request: new Request(url),
  })
  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true })
  await server.connect(transport)

  const response = await transport.handleRequest(
    new Request(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
  )
  return ((await response.json()) as McpAnswer).result
}

// Claude hides a tool with a list in "items", JSON Schema 2020-12 does not allow it
test("no tool has a list in items", async () => {
  const { tools } = await askMcpServer("tools/list")
  const hidden = tools.filter((tool) => JSON.stringify(tool).includes('"items":['))

  expect(tools.map((tool) => tool.name)).toContain("subsections_create")
  expect(hidden.map((tool) => tool.name)).toEqual([])
})

test("an error in a tool reaches the client as a readable message", async () => {
  vi.mocked(listProjectsForMcp).mockRejectedValue(new Error("Projekt nicht gefunden"))

  const result = await askMcpServer("tools/call", { name: "projects_list", arguments: {} })

  expect(result).toEqual({
    isError: true,
    content: [{ type: "text", text: "Projekt nicht gefunden" }],
  })
})
