import {cpSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

// Cache versioned weights locally. Leave any unexpected local file untouched.
const models = [
  ['hand_landmarker.task', 'hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
    'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1'],
  ['face.tflite', 'face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
    'b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f'],
  ['table.tflite', 'object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite',
    '0720bf247bd76e6594ea28fa9c6f7c5242be774818997dbbeffc4da460c723bb']
]
mkdirSync('public/vision', {recursive:true})
async function prepareModel([name, path, digest]) {
  const file = 'public/vision/' + name
  const url = 'https://storage.googleapis.com/mediapipe-models/' + path
  const cached = existsSync(file)
  let data
  if (cached) {
    data = readFileSync(file)
  } else {
    console.log('Downloading', name)
    try {
      const response = await fetch(url, {signal:AbortSignal.timeout(90000)})
      if (!response.ok) throw Error('HTTP ' + response.status)
      data = Buffer.from(await response.arrayBuffer())
    } catch (cause) {
      throw Error('Download failed. Save ' + url + ' as ' + file + ' and retry.', {cause})
    }
  }
  if (createHash('sha256').update(data).digest('hex') !== digest) {
    throw Error('SHA-256 mismatch for ' + file + '. Check the model version at ' + url)
  }
  if (!cached) writeFileSync(file, data, {flag:'wx'})
}

await Promise.all(models.map(prepareModel))
cpSync('LICENSE','public/SlimeFableAR-LICENSE.txt')
for(const [from,to] of [['@8thwall/engine-binary/dist','xr'],['@mediapipe/tasks-vision/wasm','vision/wasm']]){
  mkdirSync('public/'+to,{recursive:true})
  cpSync('node_modules/'+from,'public/'+to,{recursive:true})
}
cpSync('node_modules/three/LICENSE','public/THREE-LICENSE.txt')
cpSync('node_modules/@8thwall/engine-binary/LICENSE','public/XR-LICENSE.txt')
cpSync('node_modules/@techstark/opencv-js/dist/opencv.js','public/vision/opencv.js')
cpSync('node_modules/@techstark/opencv-js/LICENSE','public/OPENCV-JS-LICENSE.txt')
