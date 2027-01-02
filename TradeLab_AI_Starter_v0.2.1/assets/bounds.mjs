// LWC 5.0.9 handles drag, pinch and wheel constraints inside the time scale.
export function bounds(chart,host){
  const scale=chart.timeScale()
  let count=0
  function resize(){
    const w=scale.width()
    if(w>0&&count)scale.applyOptions({minBarSpacing:w/count,maxBarSpacing:w/Math.min(12,count)})
  }
  scale.applyOptions({fixLeftEdge:true,fixRightEdge:true,rightOffset:0})
  scale.subscribeSizeChange(resize)
  scale.subscribeVisibleLogicalRangeChange(range=>{
    if(range)host.dataset.visible=[range.from,range.to].join(',')
  })
  return (n=count+1)=>{
    const before=count
    count=n
    if(!before||before!==n)resize()
  }
}
