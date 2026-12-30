export type Truth = boolean | null
export type LinkStatus = 'readable' | 'web_read' | 'app_shell' | 'unconfirmed' | 'listed' | 'source' | 'dataset'
export interface Resource {
  id: string
  name: string
  homepage: string
  directUrl: string
  category: string
  subcategory: string
  kind: string
  description: string
  useCases: string[]
  value: string
  paidAlternatives: string[] | null
  access: string[]
  limitations: string
  login: Truth
  creditCard: Truth
  commercial: Truth
  usage: {source:string, scope:string, basis:'terms'|'license'|'unresolved', checkedAt:string}
  license: string | null
  api: Truth
  download: Truth
  offline: Truth
  platforms: string[] | null
  difficulty: string
  languages: string[] | null
  keywords: string[]
  related: string[]
  sources: string[]
  verification: {
    checkedAt: string
    method: string
    evidence: string
    link: {status:LinkStatus, http:number|null, checkedAt:string, redirect:boolean}
  }
  package: {registry:string, package:string, version:string, artifactCount:number} | null
  editorialRating: number|null
  score: number|null
  scoreBreakdown: Record<string,number>|null
}
export type Card = Pick<Resource,'id'|'name'|'description'|'directUrl'|'category'|'subcategory'|'kind'|'access'|'login'|'creditCard'|'commercial'|'api'|'offline'|'download'|'difficulty'|'platforms'|'languages'|'score'|'limitations'> & {status:LinkStatus, source:string, tags?:string[], proof?:string}
export type Right={id:string,title:string,resourceId:string,who:string,what:string,conditions:string,deadline:string,steps:string[],complaint:string,letter?:string,source:string,keywords:string[],extraSources?:string[],verifiedAt:string}
export type Tip={id:string,title:string,resourceId:string,text:string,source:string,verifiedAt:string,extraSources?:string[]}
export type ManualReview={
  original:string, destination:string, checkedAt:string, mode:'browser'|'web',
  outcome:'readable'|'restricted'|'uncertain', note:string, source:string
}
export type Audit={checkedAt:string,direct:string,http:number|null,sourcesRead:number,sourcesTotal:number,evidence:string,note?:string,source?:string,manual?:ManualReview}
export type Extras={
  rights:Right[], tips:Tip[], profiles:Record<string,string[]>,
  municipalities:{code:string,name:string,url:string,branches:number|null}[],tags:Record<string,string[]>
}
export type SearchEntry = Card & Pick<Resource,'keywords'|'paidAlternatives'|'useCases'>
export type Workflow = {
  id:string, title:string, level:string, skills:string[], formats:string[], outcome:string, keywords:string[],
  steps:{step:number, resourceId:string, action:string}[]
}
export type Collection = {id:string, title:string, summary:string, resourceIds:string[]}
export type Topic = {id:string,name:string,count:number,keywords:string[]}
export type Category = Topic & {subcategories: Topic[]}
export type Profession = {
  id:string, title:string, sector:string, description:string, keywords:string[], resourceIds:string[], guideIds:string[]
}
export interface Catalog {
  professions: Profession[]
  entries: SearchEntry[]
  guides: Workflow[]
  categories: Category[]
  collections: Collection[]
  published: Record<string,string>
  extras?:Extras
  audit?:Record<string,Audit>
}
export interface Manifest {
  labels:Record<string,string>
  index:string, parts:string[], start:Card[], total:number, topics:number, professions:number, guides:number, access:Record<string,string>
}
