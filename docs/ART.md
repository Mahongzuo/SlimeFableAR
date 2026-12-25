# 美术记录

本项目的场景与绘画素材使用 image_gen 辅助制作。下列为最终素材、项目内位置和生成提示词组。游戏中的角色由 Three.js 实时绘制，渲染使用 3D 网格、程序化形变和独立叶面。试玩背景是生成的场景图，打开摄像头后采用实时画面。

## 首页

public/wide.webp 和 public/tall.webp 分别为横竖构图。先制作日系动画手绘封面，再保留角色，替换天空与草地。横版左侧、竖版上方留白给标题。标题使用 Ma Shan Zheng，说明和操作使用 LXGW WenKai Medium，网页子集只收录所需字形。

> A magical summer wind. A luminous cel-painted green wind slime with two little leaves, tiny eyes, pink blush and an open smile. On the right half of a windswept summer meadow, following a yellow butterfly. Keep the entire outside world photographic with natural textures and lighting, dappled grass, distant windmill and rolling hills, an airy, pale sky. Leave the left half quiet for dark titles. No writing, no interface. Portrait version with the same sunlit photographic background, character and butterfly in the lower half, eyes at 72 percent down, upper half clear pale sky for the title.

## 试玩

public/table.webp 与 public/desk-tall.webp 为同场景横版和竖版。

> A bright summer morning in a Japanese illustrator's cottage. Realistic photography. Warm maple writing desk with subtle dappled leaf shadows and a softly out-of-focus sunlit garden through a wooden window. White cosmos in a glass jam jar beside worn books on the left, a cream strawberry mug on a gingham coaster on the right. Keep the center of the desk completely empty. No characters, text or interface. For the 9:19 portrait, pull back a little and keep the central lower 61 percent unobstructed.

## 风史莱姆初版参考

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
- V0.4 让同一检测器区分餐桌建议和取物候选。选中局部在独立 Worker 运行 GrabCut，影像不写入成长数据。

## V0.4 六属性

`public/elements.webp` 为内置 imagegen 辅助生成的 1536 × 1024 图集，转换为 WebP。上排风、火、水，下排雷、物、暗。着色器在同一软体上混合正侧投影、动态纹理和独立的程序表情。背面不绘制五官。风的叶子沿用作者提供的原画，其他头饰由 Canvas 绘制并按需创建精灵，随头顶压缩。卡片为独立绘本头像，不含相机画面。`src/snacks.ts` 是六份手绘 SVG 点心。以上新增原创内容沿用仓库 MIT 许可。

### 图集生成提示词

> Create a professional Japanese animation art department texture atlas, landscape 1536x1024 aspect 3:2, a perfectly regular 3 column by 2 row grid of SIX full-bleed SQUARE painted material samples with absolutely ZERO gutters, borders, labels or margins. These are UV skin textures for six adorable magical jelly slimes, the ENTIRE square is filled with pigment edge to edge. Absolutely NO characters, eyes, faces, mouths, figures, outlines, spherical edges, ground, horizon, landscape, text, icons, or empty background. Gorgeous lush highly detailed hand painted traditional anime cel gouache, individual varied broad broken brushstrokes and fine streaks like translucent liquid and caustics glints of creamy light, saturated but delicate. In EVERY panel: lighter upper left, medium saturated peaceful low contrast empty pigment across center and upper middle (for adding face later), deeper lower right, dancing diagonal brushstroke swirls toward lower third. Each design entirely different:
> UPPER LEFT fresh lime leaf green to jade mint, ribbons of pale lemon golden sunlight blowing diagonally across lower third, buttery highlights.
> UPPER MIDDLE persimmon orange and glowing honey fire jelly, flowing fiery scarlet vermilion tongues licking up from bottom, glowing luminous golden inner core low in center, sparse embers.
> UPPER RIGHT clear turquoise azure water, underwater pool refraction in lower third, a few beautiful glistening water bubbles at sides, light blue ripples.
> LOWER LEFT vibrant periwinkle blue to electric violet with bright branching golden lightning veins concentrated at sides and bottom, indigo pockets.
> LOWER MIDDLE rich warm amber ochre and caramel mineral gemstone, textured translucent honey faceted rocks with thin gleaming cracks and striations at bottom and sides.
> LOWER RIGHT deep dark plum violet navy and lavender milky way nebula, exquisite tiny star dust trails and little four-point stars, aurora violet swirl at bottom.
> Keep exact grid boundaries at x=1/3,2/3 and y=1/2. Color fills completely all the way to rectangular edges.
