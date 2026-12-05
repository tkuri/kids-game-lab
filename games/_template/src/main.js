import { storage } from '../../../shared/storage.js';
const save=storage('__GAME_ID__');let score=0;const star=document.querySelector('#star');
star.addEventListener('click',()=>{score++;document.querySelector('#score').textContent=`${score} こ`;star.style.left=`${Math.random()*70}%`;star.style.top=`${Math.random()*65}%`;save.save({best:Math.max(score,save.load({best:0}).best)});});
document.querySelector('#reset').addEventListener('click',()=>{score=0;document.querySelector('#score').textContent='0 こ';});
