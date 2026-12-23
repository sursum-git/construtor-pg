const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const file of ["vendor/jquery/jquery-4.0.0.min.js", "kendo/js/kendo.all.min.js",
      "src/crud-engine/CrudUtils.js", "src/crud-engine/CrudKendoGridRenderer.js"]) {
      await page.addScriptTag({path: path.resolve(file)});
    }
    await page.evaluate(async () => {
      const renderer = new CrudKendoGridRenderer({
        definition: {grid:{hierarchyTree:true,columns:[]}, api:{read:{url:"/read"}},
          dataModel:{primaryKey:"id",fields:{id:{type:"integer"}}}},
        httpClient:{request:async ({data}) => {
          window.reference = data.referencia;
          return {data:[],total:0,participantes:[{id:1,text:"Raiz"}],referencia_sugerida:"2096-04-01",arvore:data.referencia === "2026-01-01" ? [] : [
            {id:3,parentId:2,text:"<img src=x>"},
            {id:1,parentId:null,text:"Raiz"},
            {id:4,parentId:1,text:"Outro"},
            {id:2,parentId:1,text:"Equipe"}
          ]};
        }}
      });
      renderer.render($(document.body));
      await renderer.waitForInitialRead();
    });
    assert.match(await page.evaluate(() => window.reference || ""), /^\d{4}-\d{2}-\d{2}$/);
    const tree = page.locator(".crud-hierarchy");
    assert.equal(await tree.locator("li li li").innerText(), "<img src=x>");
    assert.equal(await tree.locator("img").count(), 0);
    await tree.getByText("Recolher tudo").click();
    await tree.locator("li li li").waitFor({state:"hidden",timeout:3000});
    await tree.getByText("Expandir tudo").click();
    await tree.locator("li li li").waitFor({state:"visible",timeout:3000});
    await tree.locator("input").fill("2026-01-01");
    await tree.getByText("Nenhum vínculo nesta data.").waitFor({timeout:3000});
    await tree.getByText("Sem vínculo na data (1)").waitFor({timeout:3000});
    await tree.getByText("Ver vínculos em 01/04/2096").click();
    await tree.locator("li li li").waitFor({state:"visible",timeout:3000});
    assert.equal(await tree.locator("input").inputValue(), "2096-04-01");
    console.log("OK árvore multinível, texto seguro, controles e vigência");
  } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
