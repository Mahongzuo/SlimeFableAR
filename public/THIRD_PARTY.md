# SlimeFableAR 第三方资源

本项目的 MIT 授权只覆盖仓库中的原创内容。第三方组件请按各自条款使用。发布构建时，请保留 dist 目录中的许可、版权声明与资源。

| 组件 | 用途与许可 |
| --- | --- |
| [Three.js](https://github.com/mrdoob/three.js) | 3D 渲染。MIT，构建时复制到 THREE-LICENSE.txt。 |
| [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) | 浏览器推理。Apache 2.0，见 [Apache-2.0.txt](Apache-2.0.txt)。 |
| [OpenCV.js](https://github.com/TechStark/opencv-js) | 图像跟踪。构建时从 @techstark/opencv-js 复制原有 OPENCV-JS-LICENSE.txt。 |
| [Ma Shan Zheng](https://github.com/google/fonts/tree/main/ofl/mashanzheng) | 标题网页字体子集 brush.woff2，见 [SIL OFL](MaShanZheng-OFL.txt)。 |
| [LXGW WenKai](https://github.com/lxgw/LxgwWenKai) | 界面网页字体子集 kai.woff2，见 [SIL OFL 与保留字体名称条款](WenKai-OFL.txt)。 |

## 视觉模型

构建脚本从 Google 的 MediaPipe 模型存储获取固定版本的 [Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker)、[BlazeFace](https://ai.google.dev/edge/mediapipe/solutions/vision/face_detector) 和 [EfficientDet Lite0](https://ai.google.dev/edge/mediapipe/solutions/vision/object_detector)。模型权重没有提交到本源码仓库。模型的使用与分发适用各自上游条款。

## 8th Wall XR Engine

Created by Niantic Spatial. Copyright © 2026 Niantic Spatial, Inc. All rights reserved.

手机空间定位使用 @8thwall/engine-binary 分发的原版引擎。引擎依据 XR Engine License Agreement 单独授权，包含免责声明。安装后见 public/XR-LICENSE.txt，构建后见 dist/XR-LICENSE.txt 及 xr/LICENSE。

请阅读 [8th Wall 许可说明与协议入口](https://8thwall.org/docs/engine/license)，特别留意原样分发、署名、禁止修改引擎、竞争性用途及特定付费产品限制。使用此引擎不表示获得 Niantic Spatial 的认可或赞助。
