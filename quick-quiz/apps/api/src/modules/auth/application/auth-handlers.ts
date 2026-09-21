import type { AuthPort } from '../domain/auth-port.js';
export class AuthenticateAdmin { constructor(private readonly port:AuthPort){} execute(email:string,password:string){return this.port.authenticate(email,password);} }
export class GetCurrentAdmin { constructor(private readonly port:AuthPort){} execute(token:string){return this.port.current(token);} }
export class LogoutAdmin { constructor(private readonly port:AuthPort){} execute(token:string){return this.port.logout(token);} }
