import { describe, expect, it } from 'vitest';
import { assignRules, validateTemplateRules, type Candidate } from './template.js';
const candidate=(id:string,topic:string):Candidate=>({questionId:id,revisionId:`r-${id}`,topic,type:'SINGLE_CHOICE',difficulty:2,tags:[],points:2,prompt:id});
describe('template selection',()=>{
 it('finds a unique set across overlapping rules',()=>{const candidates=[candidate('a','Identity'),candidate('b','Identity'),candidate('c','Access')];const result=assignRules([{orderIndex:0,count:1,pointsEach:2,topicFilter:'Identity'},{orderIndex:1,count:1,pointsEach:2}],candidates);expect(result).toHaveLength(2);expect(new Set(result?.map(item=>item.questionId)).size).toBe(2);});
 it('reports impossible overlapping rules',()=>{const result=validateTemplateRules({subjectId:'s',name:'Test',shuffleQuestions:true,shuffleOptions:true,rules:[{orderIndex:0,count:1,pointsEach:2,topicFilter:'Identity'},{orderIndex:1,count:1,pointsEach:2,topicFilter:'Identity'}]},[candidate('a','Identity')]);expect(result.valid).toBe(false);expect(result.errors.join(' ')).toMatch(/unique|needs/);});
});
