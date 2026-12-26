import {challengeQuestions} from './samples.js';
import {openDialog} from './ui.js';

export function initChallenge({onSample,onReal,onEvent}){
 const $=id=>document.getElementById(id),dialog=$('challengeDialog');
 const questions=challengeQuestions();
 let index=0,revealed=false,completed=false;
 function render(){
  const q=questions[index];
  $('challengeProgress').textContent='Check '+(index+1)+' of '+questions.length;
  $('challengeMeter').max=questions.length;
  $('challengeMeter').value=index+(revealed?1:0);
  $('challengeQuestion').textContent=q.prompt;
  $('challengeChoices').replaceChildren();
  for(const option of q.options){
   if(revealed){
    const row=document.createElement('p');row.className='challenge-option '+(option.correct?'answer-right':'answer-other');row.textContent=(option.correct?'✓ ':'')+option.label;$('challengeChoices').append(row);
   }else{
    const b=document.createElement('button');b.type='button';b.className='secondary challenge-option';b.textContent=option.label;
    b.addEventListener('click',()=>reveal(option.correct));$('challengeChoices').append(b);
   }
  }
  $('challengeExplanation').hidden=!revealed;
  $('challengeShow').hidden=revealed;
  $('challengeNext').hidden=!revealed||index===questions.length-1;
  $('challengeDone').hidden=!(revealed&&index===questions.length-1);
  $('challengeBack').disabled=index===0;
 }
 function reveal(correct){
  if(revealed)return;
  revealed=true;
  $('challengeExplanation').textContent=(correct===true?'Exactly. ':correct===false?'Take another look. ':'')+questions[index].explanation;
  onEvent('challenge_reveal',{check:questions[index].id});
  if(index===questions.length-1&&!completed){completed=true;onEvent('challenge_complete');}
  render();
  $('challengeExplanation').focus();
 }
 function restart(){index=0;revealed=false;completed=false;render();onEvent('challenge_start');$('challengeQuestion').focus();}
 $('challengeOpen').onclick=()=>{openDialog(dialog);restart();};
 $('challengeOpen').disabled=false;
 $('challengeRestart').onclick=restart;
 $('challengeShow').onclick=()=>reveal(null);
 $('challengeNext').onclick=()=>{index++;revealed=false;render();$('challengeQuestion').focus();};
 $('challengeBack').onclick=()=>{if(index>0){index--;revealed=false;render();$('challengeQuestion').focus();}};
 $('challengeSample').onclick=()=>{dialog.close();onSample();};
 $('challengeReal').onclick=()=>{dialog.close();onEvent('challenge_real_click');onReal();};
}
