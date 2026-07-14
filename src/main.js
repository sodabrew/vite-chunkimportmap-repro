const app=document.getElementById("app")
app.textContent="loaded"
document.body.addEventListener("click",async(e)=>{
  if(e.target.id==="p1")app.textContent=(await import("./pages/page1.js")).page1()
  if(e.target.id==="p2")app.textContent=(await import("./pages/page2.js")).page2()
})
