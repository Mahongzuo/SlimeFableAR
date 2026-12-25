# 美术记录

本项目的场景与绘画素材使用 image_gen 辅助制作。下列为最终素材、项目内位置和生成提示词组。游戏中的角色由 Three.js 实时绘制，渲染使用 3D 网格、程序化形变和独立叶面。试玩背景是生成的场景图，打开摄像头后采用实时画面。

## 首页

public/wide.webp 和 public/tall.webp 分别为横竖构图。先制作日系动画手绘封面，再保留角色，替换天空与草地。横版左侧、竖版上方留白给标题。标题使用 Ma Shan Zheng，说明和操作使用 LXGW WenKai Medium，网页子集只收录所需字形。

> A magical summer wind. A luminous cel-painted green wind slime with two little leaves, tiny eyes, pink blush and an open smile. On the right half of a windswept summer meadow, following a yellow butterfly. Keep the entire outside world photographic with natural textures and lighting, dappled grass, distant windmill and rolling hills, an airy, pale sky. Leave the left half quiet for dark titles. No writing, no interface. Portrait version with the same sunlit photographic background, character and butterfly in the lower half, eyes at 72 percent down, upper half clear pale sky for the title.

## 试玩

public/table.webp 与 public/desk-tall.webp 为同场景横版和竖版。

> A bright summer morning in a Japanese illustrator's cottage. Realistic photography. Warm maple writing desk with subtle dappled leaf shadows and a softly out-of-focus sunlit garden through a wooden window. White cosmos in a glass jam jar beside worn books on the left, a cream strawberry mug on a gingham coaster on the right. Keep the center of the desk completely empty. No characters, text or interface. For the 9:19 portrait, pull back a little and keep the central lower 61 percent unobstructed.

## 风史莱姆

public/wind.png 保留作者提供的 852 × 1846 参考图。按参考图的原始像素坐标为身体与叶片分别分配 UV。草和花挡住了部分下摆，使用 public/paint.webp 补绘底层，叠加绿色轮廓线、裙褶的亮暗及接触阴影。阴影为解析近似，未使用全场景 AO。叶柄、长叶和短叶由横截面控制。闭眼、抚摸及着地状态会改变外观。

> Make a clean 2:1 wide close-up texture reference of only the green jelly body in the supplied painting. Retain the vivid chartreuse gold strokes, green jade lower right, honey sunlight, diagonal translucent paint strokes and broad watercolor caustic swirls. Plump dome with widened lips gently puddling at the left and right, continuous rounded lower edge, olive fine ink outline. Complete missing strokes behind grass. No leaves, no face, no shadows outside the body, pale cream background.

## 模型和字体来源

前两个模型下载后依次放在 `public/vision/hand_landmarker.task` 和 `public/vision/face.tflite`，桌面模型见下方。版本与校验值可在 [tools/assets.mjs](../tools/assets.mjs) 查看。


- https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
- https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite
- https://github.com/google/fonts/tree/main/ofl/mashanzheng
- https://github.com/lxgw/LxgwWenKai
- Three.js、MediaPipe Tasks Vision、8th Wall 的版本与依赖树见 package-lock.json。

## 桌面跟踪

- 桌面建议使用本地 [MediaPipe Object Detector](https://ai.google.dev/edge/mediapipe/solutions/vision/object_detector) 的 [EfficientDet Lite0 int8 v1 模型](https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite)，存放于 public/vision/table.tflite。SHA256 为 0720BF247BD76E6594EA28FA9C6F7C5242BE774818997DBBEFFC4DA460C723BB。
- 本地视觉跟踪使用 @techstark/opencv-js 4.11.0-release.1，构建时复制脚本及许可。空间定位接口参考 [8th Wall XR Controller](https://8thwall.org/docs/api/engine/xrcontroller)。
- 原画只投影到朝前的曲面，侧后方复用无脸补绘材质。叶片随模型绕接触点旋转。
