# 第三方前端库

首页皮肤预览依赖两个上游库，均按发布包放入仓库，不做二次打包。

| 目录 | 版本 | 上游 |
| --- | --- | --- |
| `three/` | 0.185.1 | https://github.com/mrdoob/three.js |
| `minevo3d/` | 1.1.3 | https://github.com/DryanFTH/Minevo3D |

`three/examples/jsm/controls/OrbitControls.js` 供 Minevo3D 的相机控制使用。`minevo3d/minevo3d.js` 只是入口，实现都在 `viewer-DXCAjI8A.js`，升级时两个文件一起替换。

两者的 MIT 许可证分别放在各自目录下。

界面启用了 `script-src 'self'`，内联 import map 会被拦截，所以 `minevo3d/viewer-DXCAjI8A.js` 与 `three/examples/jsm/controls/OrbitControls.js` 里指向 `three` 的裸导入已经改成相对路径。升级时先替换文件，再按同样方式改这两处导入。