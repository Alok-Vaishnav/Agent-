export class AgentServiceError extends Error {
  constructor(message, statusCode = 502) {
    super(message);
    this.name = 'AgentServiceError';
    this.statusCode = statusCode;
    this.expose = true;
  }
}
