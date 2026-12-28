import { test, expect } from '@playwright/test'
import { build } from 'esbuild'
import { compile } from 'svelte/compiler'
import { readFileSync } from 'node:fs'

const adapters = {
  react: `import {createRoot} from 'react-dom/client'
    import {createElement} from 'react'
    import {HemangionFlow} from './bindings/react.js'
    const root=createRoot(document.body)
    root.render(createElement(HemangionFlow,props))
    window.replace=()=>root.render(createElement(HemangionFlow,{...props,nodes:[]}))`,
  vue: `import {createApp,h,ref} from 'vue'
    import {HemangionFlow} from './bindings/vue.js'
    const nodes=ref(props.nodes)
    createApp({render:()=>h(HemangionFlow,{...props,nodes:nodes.value})}).mount(document.body)
    window.replace=()=>nodes.value=[]`,
  svelte: `import {mount} from 'svelte'
    import {createClassComponent} from 'svelte/legacy'
    import HemangionFlow from './bindings/HemangionFlow.svelte'
    const app=createClassComponent({component:HemangionFlow,props,target:document.body})
    window.replace=()=>app.$set({nodes:[]})`,
}
for (const [name, code] of Object.entries(adapters))
  test(name + ' editor loads, emits edits and receives new nodes', async ({ page }) => {
    const result = await build({
      stdin: {
        resolveDir: process.cwd(),
        contents: `
    const props={settings:{radius:7},name:'Embedded',nodes:[{id:'one',position:{x:0,y:0},data:{label:'Start'}}],edges:[],onChange:g=>window.graph=g}
    ${code}`,
      },
      bundle: true,
      write: false,
      conditions: ['browser'],
      plugins: [
        {
          name: 'svelte',
          setup(b) {
            b.onLoad({ filter: /\.svelte$/ }, ({ path }) => ({
              contents: compile(readFileSync(path, 'utf8'), { filename: path }).js.code,
            }))
          },
        },
      ],
    })
    await page.route('**/host.html', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><body style="margin:0;height:100vh"></body>',
      }),
    )
    await page.goto('/host.html')
    await page.addScriptTag({ content: result.outputFiles[0].text })
    const frame = page.frameLocator('iframe')
    await expect(frame.locator('.node strong')).toHaveText('Start')
    await expect(frame.locator('.node')).toHaveCSS('border-radius', '7px')
    await frame.locator('#note').click()
    await expect.poll(() => page.evaluate(() => window.graph?.nodes.length)).toBe(2)
    await page.evaluate(() => window.replace())
    await expect(frame.locator('.node')).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.length)).toBe(0)
  })
