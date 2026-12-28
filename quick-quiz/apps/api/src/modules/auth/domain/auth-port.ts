export type AdminIdentity={id:string;email:string;displayName:string;role:string};
export interface AuthPort { authenticate(email:string,password:string):Promise<{admin:AdminIdentity;token:string}|null>; current(token:string):Promise<AdminIdentity|null>; logout(token:string):Promise<void>; }
