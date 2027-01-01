import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'

await build({
  entryPoints:['main.js'],bundle:true,minify:true,outfile:'game.js',
  loader:{'.jpg':'dataurl','.hdr':'dataurl','.geojson':'json'}
})
const read=path=>readFile(path,'utf8')
const [html,css,js,license]=await Promise.all([
  read('index.html'),read('style.css'),read('game.js'),read('node_modules/three/LICENSE')
])
const credits='Three.js\n'+license+'\nSky and asphalt by Poly Haven (CC0)\nhttps://polyhaven.com/a/qwantani_sunset_puresky\nhttps://polyhaven.com/a/asphalt_01'
const campusCredit='\nCampus map data © OpenStreetMap contributors (ODbL)\nhttps://www.openstreetmap.org/copyright'+
  '\nCampus photography from the Chandigarh University 360° virtual tour on iViewD\nhttps://iviewd.com/cu2/'+
  '\nGate, academic buildings, sports facilities, shops, underpass, D-block arcade, hostels and aerial views. See campus/photos/README.md and survey/README.md for coverage and usage notes.'+
  '\nSupplementary grass, brick paving and leaf textures by Poly Haven (CC0)\nhttps://polyhaven.com/a/grass_ground\nhttps://polyhaven.com/a/red_brick_pavers\nhttps://polyhaven.com/a/tree_small_02'
const standalone=html
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace('<script src="game.js"></script>',()=> '<!--\n'+credits+campusCredit+'\n-->\n<script>'+js+'</script>')
await writeFile('Apex Drive.html', standalone)
await writeFile('CREDITS.txt',credits+campusCredit+'\n')
console.log('Created Apex Drive.html and game.js')
