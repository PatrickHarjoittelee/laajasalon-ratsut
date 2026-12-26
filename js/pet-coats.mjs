// Independent, free coat choices. Index 0 is the exact colour palette shipped
// with each original variant. Identity and breed shape are never changed.
const variants={
 dog:[
  [{label:'Musta',coat:'#312d2a',light:'#484039',ear:'#292620'}, {label:'Hiekankeltainen',coat:'#c29b61',light:'#e5c28a',ear:'#a77c49'}, {label:'Suklaanruskea',coat:'#6f4939',light:'#986b51',ear:'#50362e'}],
  [{label:'Kullanruskea',coat:'#c89249',light:'#f0c77b',ear:'#b97b37'}, {label:'Kermanvaalea',coat:'#d9c5a1',light:'#f5e6ca',ear:'#bb9872'}, {label:'Kuparinpunainen',coat:'#a75a31',light:'#df995e',ear:'#88432b'}],
  [{label:'Valkoruskea',coat:'#e9e1d0',light:'#fff2dd',ear:'#9a623b'}, {label:'Mustanruskea',coat:'#41332e',light:'#c19266',ear:'#302a28'}, {label:'Mustavalkoinen',coat:'#e0dedb',light:'#fcf5e8',ear:'#333039'}],
 ],
 cat:[
  [{label:'Musta',coat:'#333137',light:'#46434a',ear:'#8e6e72',eyes:'#c6be63'}, {label:'Siniharmaa',coat:'#728394',light:'#92a3ae',ear:'#b38f9b',eyes:'#b4cf84'}, {label:'Kermanvaalea',coat:'#e5d2ab',light:'#faf0d7',ear:'#dcb19e',eyes:'#759cc5'}],
  [{label:'Punainen tiikeri',coat:'#cb8043',light:'#e9b179',ear:'#d28f87',eyes:'#b8bf65',stripe:'#8e532e'}, {label:'Hopeatiikeri',coat:'#979da4',light:'#d7dce0',ear:'#c9a0a9',eyes:'#91bca5',stripe:'#545b65'}, {label:'Ruskea tiikeri',coat:'#87654f',light:'#c1a17f',ear:'#b58d83',eyes:'#c5aa61',stripe:'#4c352e'}],
  [{label:'Harmaavalkoinen',coat:'#89929a',light:'#f3ede1',ear:'#dfaeb0',eyes:'#7facdf'}, {label:'Mustavalkoinen',coat:'#29292f',light:'#f7f0e2',ear:'#c48f9d',eyes:'#b4bd72'}, {label:'Punavalkoinen',coat:'#c87c48',light:'#fbefdc',ear:'#dba39b',eyes:'#92b86e'}],
 ],
 capybara:[
  [{label:'Hunajanruskea',coat:'#b98c56',light:'#d2ad79',ear:'#8b654b'}, {label:'Punaruskea',coat:'#9c6240',light:'#bb845c',ear:'#6f4939'}, {label:'Tummanruskea',coat:'#74543e',light:'#a37a59',ear:'#553f32'}],
  [{label:'Kuparinruskea',coat:'#9c6240',light:'#bb845c',ear:'#6f4939'}, {label:'Vaalea hiekka',coat:'#c6a575',light:'#e2c89c',ear:'#a38265'}, {label:'Tummanruskea',coat:'#74543e',light:'#a37a59',ear:'#553f32'}],
  [{label:'Tummanruskea',coat:'#74543e',light:'#a37a59',ear:'#553f32'}, {label:'Hunajanruskea',coat:'#b98c56',light:'#d2ad79',ear:'#8b654b'}, {label:'Punaruskea',coat:'#9c6240',light:'#bb845c',ear:'#6f4939'}],
 ],
};
const index=(x,n)=>Number.isInteger(Number(x))&&Number(x)>=0&&Number(x)<n?Number(x):0;
function palettes(kind,variant){const v=Object.hasOwn(variants,kind)?variants[kind]:variants.dog;return v[index(variant,v.length)];}
export function petCoatChoices(kind,variant=0){return palettes(kind,variant).map(p=>({label:p.label,color:p.coat}));}
export function petCoatPalette(kind,variant=0,coat=0){const p=palettes(kind,variant);return {...p[index(coat,p.length)]};}
