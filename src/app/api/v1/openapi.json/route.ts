import { RESOURCES } from "@/server/agents/read-api";

const json = (name: "Page" | "Error") => ({ "application/json": { schema: { $ref: `#/components/schemas/${name}` } } });
const errorResponse = (description: string) => ({ description, content: json("Error") });

export function GET() {
  return Response.json({
    openapi: "3.0.3",
    info: { title: "Orqestra read API", version: "1.0.0" },
    servers: [{ url: "/api/v1" }],
    components: {
      securitySchemes: { ApiKey: { type: "http", scheme: "bearer", description: "An Orqestra API key issued for the required scope." } },
      schemas: {
        Error: { type: "object", required: ["error"], properties: { error: { type: "string" } } },
        Page: { type: "object", required: ["data", "nextCursor"], properties: {
          data: { type: "array", items: { type: "object", required: ["id"], properties: { id: { type: "string" } }, additionalProperties: true } },
          nextCursor: { type: "string", nullable: true, description: "Pass this as cursor to read the next page." },
        } },
      },
    },
    paths: Object.fromEntries(Object.entries(RESOURCES).map(([key, { scope, description }]) => [`/${key}`, {
      get: {
        summary: description, operationId: `list${key.split("-").map((part) => part[0].toUpperCase() + part.slice(1)).join("")}`,
        security: [{ ApiKey: [] }], "x-required-scope": scope,
        parameters: [
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 50 } },
          { name: "cursor", in: "query", schema: { type: "string" }, description: "The nextCursor value from a previous response." },
        ],
        responses: {
          "200": { description: "Read page", content: json("Page") },
          "400": errorResponse("Invalid pagination"),
          "401": errorResponse("Missing or invalid API key"),
          "403": errorResponse("The API key is missing the required scope"),
          "503": errorResponse("The resource is temporarily unavailable"),
        },
      },
    }])),
  });
}
