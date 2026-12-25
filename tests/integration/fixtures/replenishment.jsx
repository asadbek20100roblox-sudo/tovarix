import {createRoot} from 'react-dom/client';
import {useState} from 'react';
import {InventoryReplenishment} from '../../../src/InventoryReplenishment';
import '../../../src/style.css';
import '../../../src/client.css';
document.documentElement.dataset.tvxPalette='green';
document.documentElement.dataset.tvxMode='light';
const products=[
 {id:'a',name:'Olma',barcode:'QR-a',attributes:{unit:'kg',minimum:'1.2'},cost:12345,supplier:'PRIVATE-FIXTURE'},
 {id:'b',name:'Non',barcode:'QR-b',attributes:{unit:'dona',minimum:'8'}},
 {id:'c',name:'Suv',barcode:'QR-c',attributes:{unit:'litr',minimum:'0'}},
 {id:'d',name:'Choy',barcode:'QR-d',attributes:{unit:'kg',minimum:'3'}},
];
const stock=[{product_id:'a',quantity:.4},{product_id:'b',quantity:0},{product_id:'c',quantity:0}];
function Fixture(){
 const [loaded,setLoaded]=useState(false),[online,setOnline]=useState(true),[opened,setOpened]=useState('—');
 return <main className="workspace light" data-palette="green">
  <button type="button" data-test="load" onClick={()=>setLoaded(true)}>Load</button>
  <button type="button" data-test="offline" onClick={()=>setOnline(false)}>Offline</button>
  <output>{opened}</output>
  <InventoryReplenishment {...{products,stock,loaded,online}} lang="en" onOpen={setOpened}/>
 </main>;
}
createRoot(document.querySelector('#root')).render(<Fixture/>);
