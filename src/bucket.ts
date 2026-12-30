export function bucket(id:string,count:number) {
  let n=0
  for (const c of id) n=(Math.imul(n,31)+c.charCodeAt(0))>>>0
  return n%count
}
