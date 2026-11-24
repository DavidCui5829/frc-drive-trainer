// Delayed delivery for a test's WebSocket route that keeps message order, as a real WebSocket (TCP) does.
// One setTimeout per message does not: Node computes each timer's expiry from a "now" cached once per event-loop turn (up
// to about 1 ms stale), so of two messages arriving in one turn the later one, due a little later but with a shorter delay
// left, can expire first. With jittered delays consecutive due times are often that close, and tests/rbsync.mjs reordered
// host corrections (rbOverride) that way; each early one made the joiner request a full recovery (found 2026-11-24).
// queue(send) returns put(dueTime, message): messages leave in the order put, each no earlier than its due time.
export function orderedDelay(send,isLive=()=>true){const q=[];let timer=null;
  const pump=()=>{timer=null;const now=performance.now();while(q.length&&q[0][0]<=now+0.25){const [,m]=q.shift();if(isLive())send(m);}
    if(q.length)timer=setTimeout(pump,Math.max(0,q[0][0]-performance.now()));};
  return (due,m)=>{q.push([due,m]);if(!timer)timer=setTimeout(pump,Math.max(0,due-performance.now()));};}
