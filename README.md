# 掌心史莱姆 · SlimeFableAR

把《SlimeFable》里的六只史莱姆带到现实里。伸手接住一只，拿苹果在它眼前晃两下，看看它什么时候张嘴。你也可以试试喂它一本书。

> V0.4「万物皆可吞」预览分支。下方 Pages 链接指向已发布的稳定版。体验本分支请在本机运行。

**[🌱 在线体验](https://mahongzuo.github.io/SlimeFableAR/)** · [直接摸摸它](https://mahongzuo.github.io/SlimeFableAR/?demo) · **[下载源码 ZIP](https://github.com/Mahongzuo/SlimeFableAR/archive/refs/heads/main.zip)** · [玩法和测试](docs/GUIDE.md) · [角色与贴图](docs/ART.md) · [MIT 许可](LICENSE)

![桌面试玩实录，摸头、按扁、掌心托举和旋转查看](docs/preview.gif)

*A tiny AR pet for your browser. Hold it on your palm, pet it with your other hand, or play with a mouse. [Play online](https://mahongzuo.github.io/SlimeFableAR/) or run locally with Node.js 22. Original code and artwork in this repository are MIT licensed. Third-party components have their own terms.*

## 先玩起来

[打开网页版](https://mahongzuo.github.io/SlimeFableAR/)，点「先摸摸它」就能玩，无需安装。想让它跳到手上，点「打开相机」并允许访问。首次开启相机需要加载识别模型，建议用手机系统浏览器打开。

## 万物皆可吞

- 点左上角头像，在风、火、水、雷、物、暗之间切换。每只都能取名。每天第一次抚摸、托举和前三次投喂会增加亲密度，离开多久都不扣分。
- 点右上角「投喂」，拖出点心，或从相册圈出一块。长按窗边的书、花瓶、杯子也能取出副本。
- 开启相机，先召唤伙伴，再在它身体外按住物品约半秒。模型只认识部分物品，没认出来也可以吃。松手保留预览，点「重圈」可以修正轮廓。
- 手指带着副本靠近，等它张嘴再松手。拖走只会逗它。相机与相册影像只在本机处理，成长记录只存类别和互动数据。
- 从「伙伴手册」导出分享卡、可导入原图或全量备份。迁移前请读[存档说明](docs/GUIDE.md#备份和迁移)。

![六只伙伴的正面、侧面、背面、按压、托举与吞食](docs/companions.jpg)

## 本地开发

需要 [Node.js 22](https://nodejs.org/)（含 npm）及支持 WebGL 2 的现代浏览器。**不用摄像头也能玩**。首次安装需要联网获取依赖和约 13 MB 的识别模型。

**Windows**　下载 ZIP，解压到一个新文件夹，双击 `启动体验.cmd`。预览包自带构建，双击会打开 [V0.4 本机体验页](http://127.0.0.1:5274/)。源码包首次启动会安装依赖和构建。命令行运行 npm start 仍默认使用 5273，两个端口的成长记录相互独立。改了源码请用下面的开发模式。

**开发模式**　前两行拉取已发布版。使用 V0.4 预览包时，在解压出的项目根目录直接执行最后两行。

```sh
git clone https://github.com/Mahongzuo/SlimeFableAR.git
cd SlimeFableAR
npm ci
npm run dev
```

打开终端显示的本机网址，点击「先摸摸它」。也可以在网址末尾加 `?demo` 直达窗边木桌。直接双击 HTML 文件无法启动应用。

| 想试试 | 怎么做 |
| --- | --- |
| 摸摸头、压成饼 | 鼠标横扫头顶，按住往下拖，松手看它弹起来。触屏也可以拖动。 |
| 托起来晃两下 | 鼠标移到身体下沿，等小手翻成掌心后点击。移动鼠标，急停，再点一下放回去。触屏点「托起来」。 |
| 看看背面 | 点「转一转」后左右拖动，上下拖动调整俯仰。点「回正」复位。 |
| 让它跳上真手 | 打开相机，掌心朝镜头，手腕入镜，五指分开停稳。等它落下，再用另一只手摸它。握拳停稳可放下。 |
| 请它坐到桌上 | 对准有纹理的平面，点击选好落点。等「已锁定」再慢慢移动镜头。出画后点新位置可召回。 |
| 头顶合影 | 开启「头顶互动」，正脸上方留出空间。按快门生成无控件照片。请先征得入镜者同意。 |

相机画面和关键点在浏览器本地处理。应用不请求麦克风，不自动上传或保存照片。按右上角的关闭按钮可释放摄像头。

### 定位能做到什么？

电脑默认使用画面中的纹理跟踪落点。手机会在支持时尝试空间定位，也可以切换到桌面跟踪。纯色、反光、遮挡或快速转动会造成漂移和失锁。普通摄像头要重新看到周围纹理才能找回位置。手掌和头顶的距离来自画面估算。想在没有纹理的地方玩，可以切到「画面固定」。

## 改成你自己的小家伙

| 想改什么 | 从这里开始 |
| --- | --- |
| 换皮肤、叶子和背景 | [美术记录](docs/ART.md) · [着色器](src/paint.glsl) · [叶片](src/sprout.ts) |
| 调整软弹感 | [粒子约束](src/fluid.ts) · [托举惯性](src/carry-motion.ts) · [网格变形](src/gel.ts) |
| 增加表情、动作或叫声 | [表情](src/face.ts) · [行为](src/pet.ts) · [声音](src/sound.ts) |
| 设计新手势 | [关键点](src/tracker.ts) · [手势判断](src/gesture.ts) · [指尖按压](src/contact.ts) |
| 改进桌面定位 | [相机](src/camera.ts) · [平面跟踪](src/plane.ts) · [视觉工作线程](public/vision/plane-worker.js) |

第一次二创可以先替换 `public/table.webp` 和 `public/desk-tall.webp` 两张背景。换背景后同步调整 `src/cutout.ts` 的选区。六套身体在 `public/elements.webp`，表情位置和属性在 `src/companions.ts`，头饰见 `src/crowns.ts` 和 `src/sprout.ts`。

## 构建与分享

- `npm test` 运行逻辑测试。`npm run build` 检查 TypeScript 并生成 `dist/`，然后运行 `npm start`。另开终端执行 `npm run qa` 可用 Chrome 和模拟摄像头跑交互测试。更多指令见[操作手册](docs/GUIDE.md)。
- 首次开发或构建会自动从 Google 下载三个固定版本的模型并校验 SHA-256。若下载失败，可按[来源和文件名](docs/ART.md)手动存入 `public/vision/`，再运行 `npm run assets`。缓存正确时不会重复下载。
- 手机访问需要可信 HTTPS。将 **`dist/` 里面的内容** 部署到静态站点，保留资源和许可文件。局域网调试见[手机运行](docs/GUIDE.md#手机运行)。请勿把整个开发目录公开到网络。

## 二创与许可

欢迎下载、改编、再发布，也欢迎商用。**本仓库收录的原创代码、文档及原创美术素材统一按 [MIT](LICENSE) 授权**，包括角色图、贴图、图标和背景。分发副本或实质性部分时请保留版权及许可声明。未收录的《SlimeFable》游戏本体与其他资源不在本次授权范围内。

第三方引擎、模型、库与字体遵循各自的许可。尤其是手机空间定位使用的 8th Wall 引擎二进制另有使用与分发限制。发布衍生版本前请查看[第三方说明](public/THIRD_PARTY.md)。

如果你给它做了新技能，欢迎在 [Issues](https://github.com/Mahongzuo/SlimeFableAR/issues) 里晒一晒。
