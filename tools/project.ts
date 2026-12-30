import type {Resource, SearchEntry} from '../src/types.ts'

export function project(r:Resource):SearchEntry {
  const {id,name,description,directUrl,category,subcategory,kind,access,login,creditCard,
    commercial,api,offline,download,difficulty,platforms,languages,score,limitations,
    keywords,paidAlternatives,useCases} = r
  return {id,name,description,directUrl,category,subcategory,kind,access,login,creditCard,
    commercial,api,offline,download,difficulty,platforms,languages,score,limitations,
    keywords,paidAlternatives,useCases,status:r.verification.link.status,source:r.sources[0]}
}
