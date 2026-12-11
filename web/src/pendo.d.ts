// The Pendo agent is loaded by the install snippet, so it may be missing (for example, in local development).
interface Window {
  pendo?: {
    trackAgent: (eventType: "prompt" | "agent_response" | "user_reaction", metadata: object) => void;
  };
}
