export const palettes=['green','blue','red','gray','black'] as const;
export type ClientPalette=typeof palettes[number];
export function readPalette(storage:Pick<Storage,'getItem'>,dark:boolean):ClientPalette {
 try {const saved=storage.getItem('tovarix.palette'); if(palettes.some(p=>p===saved))return saved as ClientPalette;}catch{/* storage optional */}
 return dark?'black':'green';
}
export function selectPalette(storage:Pick<Storage,'setItem'>,palette:ClientPalette):boolean {
 try{storage.setItem('tovarix.palette',palette);storage.setItem('tovarix.system','0');}catch{/* in-session theme still works */}
 return palette==='black';
}
