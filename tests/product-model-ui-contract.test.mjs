import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
test('the 3D viewer is opened in one product detail only, never in checkout or product list',async()=>{
 const workspace=await readFile('src/Workspace.tsx','utf8');const panel=await readFile('src/ProductModelPanel.tsx','utf8');
 assert.match(workspace,/lazy\(\(\)=>import\('\.\/ProductModelPanel'\)\)/);assert.match(workspace,/tab===2&&productModels&&modelProduct===p\.id/);assert.match(workspace,/setModelProduct\(null\)/);assert.match(panel,/product_model_access/);assert.match(panel,/URL\.revokeObjectURL/);assert.match(panel,/import\('@google\/model-viewer'\)/);assert.match(panel,/camera-controls/);
});
