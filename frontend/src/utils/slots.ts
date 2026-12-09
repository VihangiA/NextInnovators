export function hourlySlots(open='08:00',close='18:00'){
 const minutes=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3));
 const text=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
 const slots=[];for(let start=minutes(open);start<minutes(close);start+=60)slots.push({start:text(start),end:text(Math.min(start+60,minutes(close)))});return slots;
}
