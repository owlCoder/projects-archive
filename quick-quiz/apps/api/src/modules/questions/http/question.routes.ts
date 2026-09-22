import type { FastifyInstance } from 'fastify';
import { CreateQuestion, GetQuestion, ListQuestions, ArchiveQuestion, PublishQuestion, QuestionHistory, SaveQuestionDraft } from '../application/question-handlers.js';
import { ConfirmQuestionImport, PreviewQuestionImport } from '../application/question-import.js';
import type { QuestionPort } from '../domain/index.js';
import type { AuthPort } from '../../auth/domain/auth-port.js';
import { validateQuestion, type QuestionDraft } from '../domain/index.js';

export function registerQuestionRoutes(app:FastifyInstance,port:QuestionPort,auth:AuthPort){
 const list=new ListQuestions(port),get=new GetQuestion(port),create=new CreateQuestion(port),save=new SaveQuestionDraft(port),publish=new PublishQuestion(port),archive=new ArchiveQuestion(port),history=new QuestionHistory(port),previewImport=new PreviewQuestionImport(port),confirmImport=new ConfirmQuestionImport(port);
 const admin=async(token?:string)=>token?auth.current(token):null;
 const input=(body:unknown):QuestionDraft=>body as QuestionDraft;
 app.get('/api/v1/admin/questions',async(req,reply)=>{if(!await admin(req.cookies.qq_admin))return reply.status(401).send();return list.execute(req.query as QuestionDraft);});
 app.post('/api/v1/admin/questions/import/preview',async(req,reply)=>{if(!await admin(req.cookies.qq_admin))return reply.status(401).send();const body=req.body as {subjectId?:string;json?:string};if(!body.subjectId||typeof body.json!=='string')return reply.status(422).send({error:{code:'INVALID_INPUT',message:'Predmet i JSON sadržaj su obavezni.'}});try{return await previewImport.execute(body.subjectId,body.json);}catch(error){return reply.status(422).send({error:{code:'INVALID_INPUT',message:error instanceof Error?error.message:'JSON nije moguće obraditi.'}});}});
 app.post('/api/v1/admin/questions/import/confirm',async(req,reply)=>{const a=await admin(req.cookies.qq_admin);if(!a)return reply.status(401).send();const body=req.body as {subjectId?:string;json?:string;publish?:boolean};if(!body.subjectId||typeof body.json!=='string')return reply.status(422).send({error:{code:'INVALID_INPUT',message:'Predmet i JSON sadržaj su obavezni.'}});try{return await confirmImport.execute(a.id,body.subjectId,body.json,body.publish===true);}catch(error){return reply.status(422).send({error:{code:'INVALID_INPUT',message:error instanceof Error?error.message:'Uvoz nije uspeo.'}});}});
 app.get('/api/v1/admin/questions/:id',async(req,reply)=>{if(!await admin(req.cookies.qq_admin))return reply.status(401).send();return await get.execute((req.params as {id:string}).id)??reply.status(404).send();});
 app.post('/api/v1/admin/questions',async(req,reply)=>{const a=await admin(req.cookies.qq_admin);if(!a)return reply.status(401).send();const errors=validateQuestion(input(req.body));if(errors.length)return reply.status(422).send({error:{code:'INVALID_INPUT',message:errors.join(' ')}});return reply.status(201).send(await create.execute(a.id,input(req.body)));});
 app.patch('/api/v1/admin/questions/:id',async(req,reply)=>{const a=await admin(req.cookies.qq_admin);if(!a)return reply.status(401).send();return save.execute(a.id,(req.params as {id:string}).id,input(req.body));});
 app.post('/api/v1/admin/questions/:id/publish',async(req,reply)=>{const a=await admin(req.cookies.qq_admin);if(!a)return reply.status(401).send();try{return await publish.execute(a.id,(req.params as {id:string}).id);}catch(error){return reply.status(422).send({error:{code:'INVALID_INPUT',message:error instanceof Error?error.message:'Pitanje nije moguće objaviti.'}});}});
 app.post('/api/v1/admin/questions/:id/archive',async(req,reply)=>{const a=await admin(req.cookies.qq_admin);if(!a)return reply.status(401).send();await archive.execute(a.id,(req.params as {id:string}).id);return reply.status(204).send();});
 app.get('/api/v1/admin/questions/:id/history',async(req,reply)=>{if(!await admin(req.cookies.qq_admin))return reply.status(401).send();return history.execute((req.params as {id:string}).id);});
}
