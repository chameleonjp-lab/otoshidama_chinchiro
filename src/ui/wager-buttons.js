// One touch can produce both pointerup and a compatibility click. Use the
// release for touch and let native clicks handle mouse, keyboard and VoiceOver.
export function bindWagerButton(button, change) {
  let touch=null, ignoreClickThrough=-1;
  button.onpointerdown=event=>{
    if(event.pointerType==='touch' && !event.isPrimary)return;
    ignoreClickThrough=-1;
    touch=event.pointerType==='touch' && event.isPrimary && event.button===0
      ? {id:event.pointerId,x:event.clientX,y:event.clientY,moved:false} : null;
  };
  function moved(event) {
    return Math.hypot(event.clientX-touch.x,event.clientY-touch.y)>10;
  }
  button.onpointermove=event=>{
    if(touch?.id===event.pointerId && moved(event))touch.moved=true;
  };
  button.onpointercancel=event=>{
    if(touch?.id!==event.pointerId)return;
    touch=null;ignoreClickThrough=event.timeStamp+800;
  };
  button.onpointerup=event=>{
    if(touch?.id!==event.pointerId)return;
    const rect=button.getBoundingClientRect();
    const inside=event.clientX>=rect.left && event.clientX<=rect.right &&
      event.clientY>=rect.top && event.clientY<=rect.bottom;
    const tap=inside && !touch.moved && !moved(event);
    touch=null;ignoreClickThrough=event.timeStamp+800;
    if(tap && !button.disabled)change();
  };
  button.onclick=event=>{
    const duplicate=event && event.timeStamp<=ignoreClickThrough && (event.detail>0 || event.pointerType==='touch');
    ignoreClickThrough=-1;
    if(!duplicate && !button.disabled)change();
  };
}
