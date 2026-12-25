export function getTextureTargetSize(width,height,maxSize=1024) {
  const sourceWidth=Math.floor(Number(width)),sourceHeight=Math.floor(Number(height));
  const limit=Math.floor(Number(maxSize));
  if(!Number.isFinite(sourceWidth)||!Number.isFinite(sourceHeight)||!Number.isFinite(limit)||sourceWidth<1||sourceHeight<1||limit<1)return null;
  const largest=Math.max(sourceWidth,sourceHeight);
  if(largest<=limit)return {width:sourceWidth,height:sourceHeight};
  const scale=limit/largest;
  return {width:Math.max(1,Math.floor(sourceWidth*scale)),height:Math.max(1,Math.floor(sourceHeight*scale))};
}
