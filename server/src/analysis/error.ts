export class Problem extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export function limit(message: string): never {
  throw new Problem(413, 'RESOURCE_LIMIT', message);
}
