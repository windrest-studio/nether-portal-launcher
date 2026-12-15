# 启动流程

启动流程分为“生成启动计划”和“真正拉起进程”两段。用户在首页点击启动按钮后，界面先打开可拖动的任务详情窗口，按顺序执行以下步骤；任何一步失败都会停在对应行并显示错误原因。

## 时序

```mermaid
sequenceDiagram
  actor User as 用户
  participant UI as 首页 / 任务窗口
  participant API as /api/minecraft/*
  participant Launcher as LauncherService
  participant Java as 本地 Java 进程

  User->>UI: 点击“启动游戏”
  UI->>API: POST launch-plan
  API->>Launcher: 读取账户、实例、设置与版本 JSON
  Launcher-->>API: Java 命令、类路径、资源路径、游戏目录
  API-->>UI: 启动计划
  UI->>User: 展示 Java、内存、加载器、账户与命令行
  User->>UI: 确认启动
  UI->>API: POST launch
  API->>Launcher: 校验计划并 spawn
  Launcher->>Java: 创建子进程
  Launcher-->>API: 进程编号与启动状态
  API-->>UI: 任务完成
```

## 步骤说明

| 步骤 | 处理内容 | 失败时的常见原因 |
| --- | --- | --- |
| 选择账户 | 读取当前账号、令牌与账户类型 | 尚未添加账户、令牌已过期 |
| 选择版本或实例 | 使用选中实例的版本、加载器与隔离目录 | 版本 JSON 缺失、实例目录被移除 |
| 解析运行设置 | Java 路径、最小/最大内存、JVM 参数、环境变量 | Java 路径无效、内存上下限冲突 |
| 读取版本元数据 | 解析 Minecraft 版本 JSON，按操作系统与特性规则筛选依赖 | 元数据损坏或缺少依赖声明 |
| 构建启动资源 | 类路径、本地库解压目录、资源索引、游戏目录与参数列表 | 依赖库或资源索引尚未安装 |
| 展示启动计划 | 首页在真正启动前展示 Java、内存、加载器、账户与命令信息 | 计划生成失败会直接提示 |
| 创建进程 | 按行为设置保持启动器显示、最小化或关闭 | 进程创建失败、文件权限不足 |

## 启动计划

`POST /api/minecraft/launch-plan` 返回的计划对象可以单独调用，用于在真正启动前检查配置，不会创建进程：

```json
{
  "versionId": "1.20.1",
  "javaPath": "/usr/bin/java",
  "minMemoryMb": 1024,
  "maxMemoryMb": 4096,
  "classpath": [".../versions/1.20.1/1.20.1.jar", "..."],
  "nativePath": ".runtime/minecraft/versions/1.20.1/natives",
  "assetIndex": ".runtime/minecraft/assets/indexes/5.json",
  "gameDirectory": ".runtime/minecraft",
  "arguments": ["-Xmx4096M", "-cp", "...", "net.minecraft.client.main.Main"]
}
```

## 任务详情窗口

- 每次启动都会打开一个模态任务窗口，行顺序与上表一致。
- 每行左侧显示等待、运行中、完成或失败状态图标；命令由正常启动计划器生成，窗口只展示真实工作进度。
- 选择“后台运行”后窗口关闭，主界面保留紧凑任务指示；选择“取消”会停止尚未完成的准备步骤。
- 游戏进程创建成功后，启动器按“启动后行为”设置保持显示、最小化或关闭窗口。