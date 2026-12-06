export function discountedSetup(list:number,sku:string,row:{
  offer:string|null;setup_cents:number|null;discount_kind:string|null;discount_units:number|null;
}){
  if(!row.discount_kind)return row.offer===sku?row.setup_cents:null;
  const units=row.discount_units;
  if(!units || !Number.isSafeInteger(units))return null;
  switch(row.discount_kind){
    case "dollars":return list-units;
    case "percent":return list-Math.round(list*units/10000);
    case "final":return units;
    default:return null;
  }
}
