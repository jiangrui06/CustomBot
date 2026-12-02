import { expect, it } from 'vitest';
import { initialState, reducer } from './store';
it('navigates to knowledge without losing the selected conversation',()=>{
 const state={...initialState,selectedId:'kept',settingsOpen:true,computerOpen:true,pluginsOpen:true};
 const page=reducer(state,{type:'showKnowledge'});
 expect(page).toMatchObject({activeView:'knowledge',selectedId:'kept',settingsOpen:false,computerOpen:false,pluginsOpen:false});
 expect(reducer(page,{type:'showChat'})).toMatchObject({activeView:'chat',selectedId:'kept'});
});
