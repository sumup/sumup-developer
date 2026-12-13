import type { APIRoute } from "astro";

export const prerender = false;

const protocolVersion = "1.0";
const integrationResources = [
  "Set up a SumUp integration agent: https://developer.sumup.com/start.md",
  "Browse integration guides: https://developer.sumup.com/llms.txt",
  "Read the API reference: https://developer.sumup.com/api/",
  "Download the OpenAPI contract: https://developer.sumup.com/openapi.json",
].join("\n");

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTextPart(part: unknown): boolean {
  return (
    isObject(part) &&
    typeof part.text === "string" &&
    (part.mediaType == null || part.mediaType === "text/plain") &&
    part.raw == null &&
    part.url == null &&
    part.data == null
  );
}

function rpcError(id: string | number | null, code: number, message: string) {
  return Response.json({ jsonrpc: "2.0", id, error: { code, message } });
}

export const POST: APIRoute = async ({ request, url }) => {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return rpcError(null, -32700, "Invalid JSON payload");
  }

  if (
    !isObject(payload) ||
    payload.jsonrpc !== "2.0" ||
    typeof payload.method !== "string" ||
    (typeof payload.id !== "string" && typeof payload.id !== "number")
  ) {
    return rpcError(null, -32600, "Invalid request");
  }

  const { id, method, params } = payload;
  const version =
    (request.headers.get("A2A-Version") ??
      url.searchParams.get("A2A-Version")) ||
    "0.3";
  if (version !== protocolVersion) {
    return rpcError(id, -32009, `Supported A2A version: ${protocolVersion}`);
  }
  if (params !== undefined && !isObject(params)) {
    return rpcError(id, -32602, "Invalid parameters");
  }
  const reply = (result: object) =>
    Response.json({ jsonrpc: "2.0", id, result });

  switch (method) {
    case "SendMessage": {
      const { message, configuration } = params ?? {};
      if (
        !isObject(message) ||
        typeof message.messageId !== "string" ||
        !message.messageId ||
        message.role !== "ROLE_USER" ||
        !Array.isArray(message.parts) ||
        message.parts.length === 0 ||
        (message.contextId != null && typeof message.contextId !== "string") ||
        (message.taskId != null && typeof message.taskId !== "string") ||
        (configuration != null && !isObject(configuration))
      ) {
        return rpcError(id, -32602, "Invalid message parameters");
      }
      if (message.taskId) return rpcError(id, -32001, "Task not found");
      const acceptedModes = configuration?.acceptedOutputModes;
      if (
        acceptedModes != null &&
        (!Array.isArray(acceptedModes) ||
          !acceptedModes.every((mode) => typeof mode === "string"))
      ) {
        return rpcError(id, -32602, "Invalid accepted output modes");
      }
      if (
        !message.parts.every(isTextPart) ||
        (acceptedModes?.length && !acceptedModes.includes("text/plain"))
      ) {
        return rpcError(
          id,
          -32005,
          "Supported message content type: text/plain",
        );
      }
      if (configuration?.taskPushNotificationConfig != null) {
        return rpcError(id, -32003, "Push notifications are unavailable");
      }
      return reply({
        message: {
          messageId: crypto.randomUUID(),
          contextId: message.contextId || crypto.randomUUID(),
          role: "ROLE_AGENT",
          parts: [{ text: integrationResources }],
        },
      });
    }
    // The agent replies immediately and never creates tasks.
    case "ListTasks": {
      const { pageSize = 50, pageToken } = params ?? {};
      if (
        typeof pageSize !== "number" ||
        !Number.isInteger(pageSize) ||
        pageSize < 1 ||
        pageSize > 100 ||
        (pageToken != null && pageToken !== "")
      ) {
        return rpcError(id, -32602, "Invalid pagination parameters");
      }
      return reply({ tasks: [], nextPageToken: "", pageSize, totalSize: 0 });
    }
    case "GetTask":
    case "CancelTask":
      return typeof params?.id === "string" && params.id
        ? rpcError(id, -32001, "Task not found")
        : rpcError(id, -32602, "A task ID is required");
    case "SendStreamingMessage":
    case "SubscribeToTask":
    case "GetExtendedAgentCard":
      return rpcError(id, -32004, "Unsupported operation");
    case "CreateTaskPushNotificationConfig":
    case "GetTaskPushNotificationConfig":
    case "ListTaskPushNotificationConfigs":
    case "DeleteTaskPushNotificationConfig":
      return rpcError(id, -32003, "Push notifications are unavailable");
    default:
      return rpcError(id, -32601, "Method not found");
  }
};
