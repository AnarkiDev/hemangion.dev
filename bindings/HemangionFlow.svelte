<script>
  import {onMount} from 'svelte'
  import {mountFlow} from './host.js'
  let {url,name,nodes=[],edges=[],settings,viewport,vertical=false,onChange,onReady}=$props()
  let root, host
  onMount(()=>{
    host=mountFlow(root,{url,name,nodes,edges,settings,viewport,vertical,onChange:g=>onChange?.(g),onReady:api=>onReady?.(api)})
    return ()=>host.destroy()
  })
  $effect(()=>{
    const next={name,nodes,edges,settings,viewport,vertical}
    host?.update(next)
  })
</script>
<div bind:this={root} style="height:100%"></div>
