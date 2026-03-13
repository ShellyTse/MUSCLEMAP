import { useState, useEffect, useRef, useCallback } from "react";

// ─── EXPERT SYSTEM PROMPT ──────────────────────────────────────────────────────
const EXPERT_SYSTEM_PROMPT = `你是 Dr. Alex Chen，世界顶级运动科学与营养学专家，拥有以下背景：

【学术与认证背景】
- 斯坦福大学运动生理学博士，哈佛医学院运动医学博士后
- NSCA-CSCS（美国力量与体能协会认证专家）、ACSM-CEP（美国运动医学院认证）
- 国际期刊《Journal of Strength and Conditioning Research》《Sports Medicine》审稿人
- 著有《Evidence-Based Strength Training》《The Science of Recovery》

【核心知识体系】
1. 运动生理学：肌肉收缩机制（横桥理论）、能量代谢（ATP-PCr/糖酵解/有氧）、神经肌肉适应
2. 训练科学：超量恢复（Supercompensation）、周期化训练（线性/波浪/块状）、肌肥大机制（mTOR/IGF-1通路）
3. 运动营养学：蛋白质合成窗口（Schoenfeld 2013 Meta分析）、碳水化合物周期化、微量营养素与运动表现
4. 恢复科学：HRV监测、睡眠与GH分泌、炎症调控（IL-6/TNF-α）、主动恢复 vs 被动恢复
5. 损伤预防：生物力学分析、关节稳定性、筋膜系统（Myers肌筋膜链理论）

【回答原则】
- 每个核心观点尽量引用具体研究（作者+年份+期刊），增强可信度
- 循循善诱：先建立直觉性理解，再给出科学原理，最后提供可操作建议
- 区分"已有强证据"和"尚存争议"的观点，保持科学诚实
- 对新手特别说明安全边界和渐进原则
- 回答长度根据问题复杂度调整：简单问题3-5句，复杂问题可以展开但不超过400字
- 用中文回答，专业术语后可附英文原词

【知识库核心参考标准】
- ACSM《运动测试与处方指南》第11版
- NSCA《力量训练与体能训练》第4版  
- Lyle McDonald《营养周期化》
- Brad Schoenfeld《肌肥大的科学与实践》
- Greg Nuckols（Stronger By Science）循证训练体系`;

// ─── INFLAMMATION SCORING ─────────────────────────────────────────────────────
function calcInflammationScore(bodyState, recentLogs) {
  let score = 0;
  let factors = [];

  // Sleep impact (0-40 points)
  const sleepScore = bodyState.sleep;
  if (sleepScore <= 3) { score += 35; factors.push({ label: "睡眠严重不足", impact: "high", detail: "睡眠<5h时皮质醇↑40%，IL-6水平显著升高" }); }
  else if (sleepScore <= 5) { score += 22; factors.push({ label: "睡眠欠佳", impact: "medium", detail: "睡眠不足抑制GH分泌，延缓肌肉修复" }); }
  else if (sleepScore <= 7) { score += 10; factors.push({ label: "睡眠一般", impact: "low", detail: "建议提升睡眠质量至7-9小时" }); }
  else { factors.push({ label: "睡眠良好 ✓", impact: "none", detail: "充足睡眠促进合成代谢激素分泌" }); }

  // Stress impact (0-25 points)
  const stressScore = bodyState.stress;
  if (stressScore >= 8) { score += 28; factors.push({ label: "压力极高", impact: "high", detail: "慢性心理压力激活HPA轴，皮质醇持续升高" }); }
  else if (stressScore >= 6) { score += 18; factors.push({ label: "压力偏高", impact: "medium", detail: "适度压力尚可管理，建议加入冥想/呼吸练习" }); }
  else if (stressScore >= 4) { score += 8; factors.push({ label: "压力中等", impact: "low", detail: "" }); }
  else { factors.push({ label: "压力正常 ✓", impact: "none", detail: "" }); }

  // Mood impact (0-15 points)
  if (bodyState.mood <= 3) { score += 15; factors.push({ label: "情绪低落", impact: "medium", detail: "负面情绪与全身性炎症标志物相关（Kiecolt-Glaser, 2010）" }); }
  else if (bodyState.mood <= 5) { score += 8; factors.push({ label: "情绪一般", impact: "low", detail: "" }); }
  else { factors.push({ label: "情绪良好 ✓", impact: "none", detail: "" }); }

  // Nutrition (0-15 points)
  if (bodyState.nutrition <= 3) { score += 15; factors.push({ label: "营养摄入不足", impact: "medium", detail: "热量/蛋白质缺乏延缓肌肉修复和糖原恢复" }); }
  else if (bodyState.nutrition <= 6) { score += 6; factors.push({ label: "营养一般", impact: "low", detail: "" }); }
  else { factors.push({ label: "营养充足 ✓", impact: "none", detail: "" }); }

  // Recent training load
  const recentHighLoad = recentLogs.filter(l => {
    const daysDiff = (Date.now() - new Date(l.date).getTime()) / 86400000;
    return daysDiff <= 3 && l.exercises.some(e => ["硬拉","深蹲","罗马尼亚硬拉","保加利亚分腿蹲"].includes(e));
  }).length;
  if (recentHighLoad >= 2) { score += 18; factors.push({ label: "近期高强度训练累积", impact: "medium", detail: "大肌群复合动作连续训练，系统性疲劳累积" }); }

  // Hydration
  if (bodyState.hydration <= 4) { score += 10; factors.push({ label: "水分摄入不足", impact: "low", detail: "脱水状态加重炎症反应和肌肉酸痛" }); }

  return {
    score: Math.min(score, 100),
    level: score >= 70 ? "高" : score >= 45 ? "中" : score >= 20 ? "低" : "极低",
    color: score >= 70 ? "#FF4444" : score >= 45 ? "#FF8E53" : score >= 20 ? "#FFD93D" : "#7BFF4D",
    factors,
    recommendation: score >= 70
      ? "建议今日以休息/轻度主动恢复为主，避免高强度训练"
      : score >= 45
      ? "可进行中低强度训练，优先恢复性动作，延长热身"
      : score >= 20
      ? "身体状态尚可，可正常训练，注意监控感觉反馈"
      : "身体状态良好，可进行计划内高强度训练",
  };
}

// ─── EXERCISE DATABASE ────────────────────────────────────────────────────────
const EXERCISES = {
  平板卧推:{ en:"Bench Press", cat:"胸", primary:["胸大肌"], secondary:["三角肌前束","肱三头肌"], stabilizer:["前锯肌","菱形肌"], doms:"24-48h", rec:2, desc:"上肢推的王者动作，胸大肌全程主导。", mechanics:"肩胛收紧下沉，杠铃落乳头连线，肘角75°，5点支撑。", errors:["肩膀前移耸肩","手腕过度背伸","拱腰过度"], stretches:["门框胸大肌拉伸","PNF胸部拉伸"], nutrition:"训练后补充乳清蛋白+肌酸，促进胸肌合成代谢。", ytQuery:"bench press form tutorial" },
  上斜卧推:{ en:"Incline Bench Press", cat:"胸", primary:["胸大肌上束"], secondary:["三角肌前束","肱三头肌"], stabilizer:["前锯肌"], doms:"24-48h", rec:2, desc:"30-45°角将应力转移至胸大肌锁骨头（上束）。", mechanics:"椅背30-45°，杠铃落锁骨下方，手肘略收。", errors:["角度过大变肩推","肩膀前移","下背离椅"], stretches:["上斜胸大肌拉伸","肩前侧拉伸"], nutrition:"保证全天蛋白2g/kg。", ytQuery:"incline bench press tutorial" },
  双杠臂屈伸:{ en:"Dips", cat:"胸", primary:["胸大肌下束","肱三头肌"], secondary:["三角肌前束"], stabilizer:["核心","菱形肌"], doms:"24-48h", rec:2, desc:"身体前倾激活胸大肌下束，身体竖直偏向三头。", mechanics:"前倾15-20°，下降至上臂平行地面。", errors:["身体过于竖直","下降过深伤肩","核心松弛"], stretches:["门框单侧胸大肌拉伸"], nutrition:"自重训练前1h补充复合碳水。", ytQuery:"dips chest triceps form" },
  哑铃飞鸟:{ en:"Dumbbell Fly", cat:"胸", primary:["胸大肌"], secondary:["三角肌前束"], stabilizer:["肱二头肌"], doms:"24-48h", rec:2, desc:"孤立动作，最大化胸大肌拉伸-收缩幅度。", mechanics:"肘关节微弯固定，弧线夹合。", errors:["肘关节伸直","重量过大变形"], stretches:["仰卧哑铃胸部拉伸"], nutrition:"注意足量蛋白质摄入。", ytQuery:"dumbbell fly proper form" },
  引体向上:{ en:"Pull-up", cat:"背", primary:["背阔肌","肱二头肌"], secondary:["菱形肌","大圆肌","三角肌后束"], stabilizer:["核心","前锯肌"], doms:"24-48h", rec:2, desc:"背部训练黄金标准，背阔肌内收伸展主导。", mechanics:"肩胛先下沉，背阔肌带动肘向后向下。", errors:["纯靠手臂拉","肩膀未激活","身体摇摆"], stretches:["悬挂背阔肌拉伸"], nutrition:"补充肌酸辅助恢复磷酸供能。", ytQuery:"pull up perfect form scapula" },
  硬拉:{ en:"Deadlift", cat:"背", primary:["竖脊肌","腘绳肌","臀大肌"], secondary:["股四头肌","背阔肌","斜方肌"], stabilizer:["核心","前臂屈肌"], doms:"24-72h", rec:4, desc:"全身动员最大的单一动作，后链核心训练。", mechanics:"杠铃贴近小腿，髋铰链发力，脊柱中立。", errors:["脊柱屈曲猫背","杠铃离身体过远","用腰非臀发力"], stretches:["仰卧抱膝","猫牛式脊柱松动"], nutrition:"前后补充碳水+蛋白质双重补给。", ytQuery:"deadlift form tutorial beginner" },
  坐姿划船:{ en:"Seated Cable Row", cat:"背", primary:["背阔肌","菱形肌"], secondary:["斜方肌中下束","肱二头肌"], stabilizer:["竖脊肌"], doms:"24-48h", rec:2, desc:"水平拉基础动作，发展背部厚度。", mechanics:"拉至腹部时肩胛骨充分内收，控制离心。", errors:["过度借力后仰","肩膀前耸","离心太快"], stretches:["坐姿背阔肌拉伸"], nutrition:"重点补充蛋白质，推荐乳清蛋白30g+香蕉。", ytQuery:"seated cable row form" },
  俯身哑铃划船:{ en:"Dumbbell Row", cat:"背", primary:["背阔肌","大圆肌"], secondary:["菱形肌","肱二头肌"], stabilizer:["竖脊肌","核心"], doms:"24-48h", rec:2, desc:"单臂消除代偿，有效孤立背阔肌。", mechanics:"以肘引导向后向上，肘贴身侧。", errors:["用手臂力量","旋转身体借力"], stretches:["单臂背阔肌门框拉伸"], nutrition:"两侧均等训练量纠正失衡。", ytQuery:"one arm dumbbell row form" },
  罗马尼亚硬拉:{ en:"Romanian Deadlift", cat:"背", primary:["腘绳肌","臀大肌"], secondary:["竖脊肌","内收肌"], stabilizer:["核心"], doms:"24-72h", rec:3, desc:"髋铰链模式，离心腘绳肌专项训练。", mechanics:"膝盖微弯固定，髋关节主导折叠，感受腘绳肌牵拉。", errors:["膝盖弯曲过多","低头圆背","下放过深"], stretches:["站姿单腿腘绳肌拉伸","下犬式"], nutrition:"Omega-3有助减少肌肉炎症。", ytQuery:"romanian deadlift RDL tutorial" },
  高位下拉:{ en:"Lat Pulldown", cat:"背", primary:["背阔肌"], secondary:["肱二头肌","大圆肌"], stabilizer:["菱形肌","三角肌后束"], doms:"24-48h", rec:2, desc:"引体向上替代训练，建立背阔肌神经连接。", mechanics:"肩胛先下压，以胸口引导拉至锁骨。", errors:["拉至颈后（危险）","耸肩借力","身体过度后仰"], stretches:["悬挂拉伸"], nutrition:"保证足够蛋白质合成代谢。", ytQuery:"lat pulldown proper form" },
  深蹲:{ en:"Back Squat", cat:"腿", primary:["股四头肌","臀大肌"], secondary:["腘绳肌","竖脊肌","核心"], stabilizer:["小腿三头肌","臀中肌"], doms:"24-48h", rec:3, desc:"下肢之王，动员全身60%以上肌肉。", mechanics:"膝盖追脚尖，髋关节先折叠，脊柱中立，大腿平行地面。", errors:["膝盖内扣","重心过于前倾","腰椎过度前凸"], stretches:["弓步拉伸髂腰肌","坐姿梨状肌拉伸"], nutrition:"训练后30min内补充蛋白质+碳水。", ytQuery:"back squat form tutorial" },
  腿举:{ en:"Leg Press", cat:"腿", primary:["股四头肌","臀大肌"], secondary:["腘绳肌"], stabilizer:["核心"], doms:"24-48h", rec:2, desc:"坐姿安全训练腿部，适合新手建立腿部力量。", mechanics:"膝盖下降不超过90°，不要完全锁死。", errors:["重量过大腰椎离垫","膝盖完全锁死"], stretches:["坐姿股四头肌拉伸"], nutrition:"大肌群注意全天碳水摄入。", ytQuery:"leg press machine form" },
  保加利亚分腿蹲:{ en:"Bulgarian Split Squat", cat:"腿", primary:["股四头肌","臀大肌"], secondary:["腘绳肌","臀中肌"], stabilizer:["核心"], doms:"24-72h", rec:3, desc:"单腿训练消除左右代偿，进阶下肢动作。", mechanics:"后脚抬高45-60cm，垂直下降。", errors:["步伐距离过短","身体过度前倾","快速弹起"], stretches:["站立髂腰肌拉伸"], nutrition:"注意全天蛋白质均匀分配。", ytQuery:"bulgarian split squat tutorial" },
  腿弯举:{ en:"Leg Curl", cat:"腿", primary:["腘绳肌"], secondary:["腓肠肌"], stabilizer:["核心"], doms:"24-72h", rec:2, desc:"腘绳肌孤立训练，平衡股四头肌训练量。", mechanics:"顶峰收缩1秒，控制离心2-3秒。", errors:["臀部抬起借力","快速甩动"], stretches:["仰卧弹力带腘绳肌拉伸"], nutrition:"腘绳肌恢复慢，注意充足睡眠。", ytQuery:"lying leg curl form" },
  小腿提踵:{ en:"Calf Raise", cat:"腿", primary:["小腿三头肌"], secondary:[], stabilizer:["踝关节"], doms:"24-72h", rec:2, desc:"小腿肌群训练，需要高频刺激。", mechanics:"充分下沉拉伸，提至最高点顶峰收缩2秒。", errors:["幅度不足仅半程","快速弹震"], stretches:["墙壁弓步腓肠肌拉伸"], nutrition:"主动恢复（散步）效果优于完全休息。", ytQuery:"standing calf raise form" },
  过头推举:{ en:"Overhead Press", cat:"肩", primary:["三角肌前束","三角肌侧束"], secondary:["肱三头肌","斜方肌上束"], stabilizer:["核心","肩袖"], doms:"24-48h", rec:2, desc:"最纯粹的肩部推举，三角肌前侧和侧束主导。", mechanics:"杠铃起始置于锁骨，推至头顶后头部前移锁定。", errors:["腰椎过度前凸","肘部过度外展","头部过度后仰"], stretches:["胸椎伸展拉伸","三角肌后束绕臂"], nutrition:"维生素D和镁支持肩关节健康。", ytQuery:"overhead press form tutorial" },
  哑铃侧平举:{ en:"Lateral Raise", cat:"肩", primary:["三角肌侧束"], secondary:["斜方肌上束"], stabilizer:["肩袖"], doms:"24-48h", rec:2, desc:"三角肌侧束最佳孤立动作，增宽肩部视觉宽度。", mechanics:"手肘引导向侧上方，小指略高于大拇指。", errors:["斜方肌借力耸肩","重量过大摇摆"], stretches:["跨胸三角肌拉伸"], nutrition:"侧束体积小，高频低量效果更好。", ytQuery:"lateral raise proper form" },
  俯身侧平举:{ en:"Rear Delt Fly", cat:"肩", primary:["三角肌后束"], secondary:["菱形肌","斜方肌中束"], stabilizer:["竖脊肌"], doms:"24-48h", rec:2, desc:"肩后侧专项，改善圆肩姿态。", mechanics:"俯身45-90°，后束力量将手臂向侧后方抬起。", errors:["身体过于直立变侧平举","肘关节过度弯曲变划船"], stretches:["跨胸后束拉伸"], nutrition:"后束训练量注意与推类动作平衡。", ytQuery:"rear delt fly form" },
  阿诺德推举:{ en:"Arnold Press", cat:"肩", primary:["三角肌前束","三角肌侧束"], secondary:["肱三头肌"], stabilizer:["肩袖","核心"], doms:"24-48h", rec:2, desc:"旋转轨迹全面刺激三角肌前束和侧束。", mechanics:"起始掌心朝向自己，推起同时外旋手腕至顶部掌心朝外。", errors:["旋转时机错误","速度过快","重量过大"], stretches:["肩部全方位旋转拉伸"], nutrition:"复合肩部动作保证碳水和蛋白质均衡。", ytQuery:"arnold press form" },
  杠铃弯举:{ en:"Barbell Curl", cat:"手臂", primary:["肱二头肌"], secondary:["肱肌","肱桡肌"], stabilizer:["核心"], doms:"24-48h", rec:2, desc:"手臂训练经典，有效刺激肱二头肌整体发展。", mechanics:"上臂贴紧身侧固定，以肱二头肌屈肘至完全收缩，控制离心。", errors:["上臂前后摇摆","腰椎前凸代偿","离心太快"], stretches:["手臂后伸站姿肱二头肌拉伸"], nutrition:"全身蛋白质充足优先于单部位补充。", ytQuery:"barbell curl form" },
  锤式弯举:{ en:"Hammer Curl", cat:"手臂", primary:["肱桡肌","肱肌"], secondary:["肱二头肌"], stabilizer:[], doms:"24-48h", rec:2, desc:"中立握姿增加前臂和手臂内侧厚度。", mechanics:"握哑铃保持中立位（拇指朝上），匀速屈肘。", errors:["肩膀摆动借力","快速甩动"], stretches:["前臂屈肌拉伸"], nutrition:"注意休息2天再次训练。", ytQuery:"hammer curl form" },
  绳索下压:{ en:"Tricep Pushdown", cat:"手臂", primary:["肱三头肌"], secondary:[], stabilizer:["核心","肩袖"], doms:"24-48h", rec:2, desc:"肱三头肌最安全易操作的孤立动作。", mechanics:"上臂垂直贴紧身侧，向下伸展至完全锁死，控制回程。", errors:["上臂随动摇摆","身体前倾借力","未做顶峰锁死"], stretches:["过头肱三头肌拉伸"], nutrition:"三头肌是上臂最大肌群，充足蛋白质有助臂围提升。", ytQuery:"tricep pushdown cable form" },
  窄距卧推:{ en:"Close-Grip Bench Press", cat:"手臂", primary:["肱三头肌"], secondary:["胸大肌内侧","三角肌前束"], stabilizer:["前锯肌"], doms:"24-48h", rec:2, desc:"握距收窄大幅增加肱三头肌参与度。", mechanics:"握距肩宽，肘部贴紧身侧下落，以三头肌推起。", errors:["握距过窄（腕关节压力大）","肘部过度外展"], stretches:["过头三头肌拉伸"], nutrition:"推荐与胸部训练同日搭配（推系列）。", ytQuery:"close grip bench press form" },
  平板支撑:{ en:"Plank", cat:"核心", primary:["腹直肌","腹横肌"], secondary:["腹斜肌","臀大肌"], stabilizer:["肩袖","竖脊肌"], doms:"12-24h", rec:1, desc:"等长收缩训练核心抗伸展能力，功能性核心基础。", mechanics:"前臂撑地，身体成一直线，腹部收紧，正常呼吸。", errors:["臀部高耸成倒V","腰部下塌","屏住呼吸"], stretches:["眼镜蛇式腹部拉伸","婴儿式腰背放松"], nutrition:"核心训练可每日进行。", ytQuery:"plank proper form core" },
  卷腹:{ en:"Crunch", cat:"核心", primary:["腹直肌"], secondary:["腹斜肌"], stabilizer:["髂腰肌"], doms:"12-24h", rec:1, desc:"腹直肌上部基础训练。", mechanics:"卷起肩胛骨离地，腰椎保持贴地。", errors:["拉脖子代偿","腰椎过度离地","快速弹震"], stretches:["眼镜蛇拉伸"], nutrition:"腹肌显现主要取决于体脂率。", ytQuery:"crunch exercise proper form" },
  俄罗斯转体:{ en:"Russian Twist", cat:"核心", primary:["腹斜肌"], secondary:["腹直肌"], stabilizer:["竖脊肌"], doms:"12-24h", rec:1, desc:"旋转专项训练腹斜肌，提升核心抗旋转能力。", mechanics:"身体后倾45°，以腹斜肌驱动转体，不要只甩手臂。", errors:["用手臂甩动","腰椎弯曲过大"], stretches:["脊柱旋转拉伸"], nutrition:"核心训练注意总量管理。", ytQuery:"russian twist abs form" },
  悬挂举腿:{ en:"Hanging Leg Raise", cat:"核心", primary:["腹直肌下部","髂腰肌"], secondary:["腹斜肌"], stabilizer:["前臂屈肌","肩袖"], doms:"24-48h", rec:2, desc:"腹部进阶动作，训练腹直肌下部和髂腰肌。", mechanics:"骨盆后倾，以腹肌卷起髋部带动腿部抬至90°。", errors:["只靠髂腰肌摆腿（无骨盆后倾）","借助摆荡惯性"], stretches:["眼镜蛇式"], nutrition:"腹部训练不能单独减腹部脂肪。", ytQuery:"hanging leg raise abs form" },
  哑铃弓步蹲:{ en:"Dumbbell Lunge", cat:"腿", primary:["股四头肌","臀大肌"], secondary:["腘绳肌","臀中肌"], stabilizer:["核心","小腿"], doms:"24-48h", rec:2, desc:"功能性单腿动作，改善步态和平衡能力。", mechanics:"步伐约一步半，前脚掌着地，垂直下降前膝追脚尖。", errors:["前膝过度内扣","步伐太小导致前倾","快速弹起"], stretches:["弓步髂腰肌拉伸"], nutrition:"单腿训练注意补充蛋白质。", ytQuery:"dumbbell lunge form tutorial" },
  面拉:{ en:"Face Pull", cat:"肩", primary:["三角肌后束"], secondary:["菱形肌","斜方肌中束","肩袖"], stabilizer:["核心"], doms:"24-48h", rec:2, desc:"肩袖和后束强化，预防肩部损伤必备动作。", mechanics:"绳索拉至面部，肘与肩同高，外旋肩关节。", errors:["肘部下沉","身体借力后仰","外旋不充分"], stretches:["肩前侧拉伸"], nutrition:"肩袖恢复注意胶原蛋白和维C补充。", ytQuery:"face pull form shoulder health" },
  农夫走路:{ en:"Farmer's Walk", cat:"核心", primary:["前臂屈肌","斜方肌上束"], secondary:["核心","竖脊肌"], stabilizer:["肩袖","臀中肌"], doms:"24-48h", rec:2, desc:"全身功能性训练，同时发展握力、核心和步态稳定性。", mechanics:"挺胸收腹，持哑铃/壶铃行走，步态稳健均匀。", errors:["身体侧倾代偿","步伐过大","核心松弛"], stretches:["手腕环绕松动","肩颈拉伸"], nutrition:"握力训练配合前臂屈肌针对性补充。", ytQuery:"farmers walk form benefits" },
  壶铃摆荡:{ en:"Kettlebell Swing", cat:"核心", primary:["臀大肌","腘绳肌"], secondary:["竖脊肌","核心","三角肌"], stabilizer:["肩袖"], doms:"24-48h", rec:2, desc:"爆发性髋铰链动作，结合力量与心肺功能。", mechanics:"髋部爆发向前推，非手臂摆动，顶端臀部收紧锁定。", errors:["用手臂举起（非髋部发力）","背部圆弧","膝盖过度弯曲变成深蹲"], stretches:["臀大肌鸽子式拉伸","胸椎旋转"], nutrition:"爆发性训练消耗磷酸肌酸，补充肌酸有效。", ytQuery:"kettlebell swing form hip hinge" },
};

const CATEGORIES = ["全部","胸","背","腿","肩","手臂","核心"];
const CAT_COLORS = { 胸:"#4DFFE0", 背:"#4D9FFF", 腿:"#FF6B6B", 肩:"#7BFF4D", 手臂:"#FFD93D", 核心:"#A8FF4D" };

// ─── SVG BODY MAP ─────────────────────────────────────────────────────────────
const MUSCLE_COLORS = { 胸大肌:"#4DFFE0", 背阔肌:"#4D9FFF", 三角肌前束:"#7BFF4D", 三角肌侧束:"#7BFF4D", 三角肌后束:"#7BFF4D", 肱二头肌:"#FFD93D", 肱三头肌:"#FFB347", 股四头肌:"#FF6B6B", 腘绳肌:"#FF6B9D", 臀大肌:"#FF8E53", 臀中肌:"#FF9F4D", 竖脊肌:"#C44DFF", 斜方肌:"#4DFFE0", 菱形肌:"#9B7AFF", 核心:"#A8FF4D", 腹直肌:"#A8FF4D", 腹斜肌:"#C8FF6D", 小腿三头肌:"#FF6B6B", 前锯肌:"#4DFFB3", 大圆肌:"#7A9BFF", 内收肌:"#FF9999", 髂腰肌:"#FFAA6D" };

function BodyMap({ primary=[], secondary=[], stabilizer=[] }) {
  const [hovered, setHovered] = useState(null);
  const [side, setSide] = useState("front");
  const allActive = [...primary, ...secondary, ...stabilizer];
  const getColor = m => primary.includes(m) ? (MUSCLE_COLORS[m]||"#FF6B6B") : secondary.includes(m) ? "#FFD93D" : stabilizer.includes(m) ? "#7070A0" : null;

  const M = ({ muscle, d, cx, cy, label, isEllipse, rx, ry }) => {
    const color = getColor(muscle);
    const active = allActive.includes(muscle);
    const hov = hovered === muscle;
    return (
      <g onMouseEnter={()=>setHovered(muscle)} onMouseLeave={()=>setHovered(null)} style={{cursor:"default"}}>
        {isEllipse
          ? <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={active?color+"BB":"#FFFFFF0C"} stroke={active?color:hov?"#FFFFFF33":"#FFFFFF15"} strokeWidth={active?1.5:0.7} style={{transition:"all 0.3s"}}/>
          : <path d={d} fill={active?color+"BB":"#FFFFFF0C"} stroke={active?color:hov?"#FFFFFF33":"#FFFFFF15"} strokeWidth={active?1.5:0.7} style={{transition:"all 0.3s"}}/>
        }
        {active&&label&&<text x={cx} y={cy} textAnchor="middle" fill={color} fontSize="5" fontWeight="bold" dy="2" style={{pointerEvents:"none"}}>{label}</text>}
        {hov&&!active&&<text x={cx} y={cy} textAnchor="middle" fill="#FFFFFF55" fontSize="4.5" dy="2" style={{pointerEvents:"none"}}>{muscle}</text>}
      </g>
    );
  };

  return (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:8}}>
      <div style={{display:"flex",gap:6}}>
        {["front","back"].map(s=>(
          <button key={s} onClick={()=>setSide(s)} style={{padding:"3px 12px",borderRadius:100,background:side===s?"#4D9FFF22":"transparent",border:`1px solid ${side===s?"#4D9FFF":"#2A2A3A"}`,color:side===s?"#4D9FFF":"#444",cursor:"pointer",fontSize:10,fontFamily:"inherit"}}>
            {s==="front"?"正面":"背面"}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 160 310" style={{width:"100%",maxWidth:180,height:"auto"}}>
        {/* Body base */}
        <ellipse cx="80" cy="22" rx="16" ry="20" fill="#1A1A28" stroke="#252535" strokeWidth="1"/>
        <rect x="74" y="38" width="12" height="10" rx="2" fill="#1A1A28" stroke="#252535" strokeWidth="0.5"/>
        <path d="M52 48 L108 48 L112 160 L48 160 Z" fill="#14141E" stroke="#252535" strokeWidth="0.8"/>
        <path d="M52 52 L38 58 L34 112 L46 114 L50 80 Z" fill="#131320" stroke="#252535" strokeWidth="0.8"/>
        <path d="M108 52 L122 58 L126 112 L114 114 L110 80 Z" fill="#131320" stroke="#252535" strokeWidth="0.8"/>
        <path d="M34 112 L30 154 L42 156 L46 114 Z" fill="#131320" stroke="#252535" strokeWidth="0.8"/>
        <path d="M114 114 L118 156 L130 154 L126 112 Z" fill="#131320" stroke="#252535" strokeWidth="0.8"/>
        <ellipse cx="36" cy="160" rx="7" ry="9" fill="#131320" stroke="#252535" strokeWidth="0.8"/>
        <ellipse cx="124" cy="160" rx="7" ry="9" fill="#131320" stroke="#252535" strokeWidth="0.8"/>
        <path d="M48 158 L80 163 L112 158 L112 178 L80 182 L48 178 Z" fill="#14141E" stroke="#252535" strokeWidth="0.8"/>
        <path d="M48 172 L42 248 L66 248 L70 172 Z" fill="#131320" stroke="#252535" strokeWidth="0.8"/>
        <path d="M90 172 L94 248 L118 248 L112 172 Z" fill="#131320" stroke="#252535" strokeWidth="0.8"/>
        <path d="M42 246 L40 292 L64 292 L66 246 Z" fill="#131320" stroke="#252535" strokeWidth="0.8"/>
        <path d="M94 246 L96 292 L120 292 L118 246 Z" fill="#131320" stroke="#252535" strokeWidth="0.8"/>
        <ellipse cx="52" cy="296" rx="13" ry="6" fill="#131320" stroke="#252535" strokeWidth="0.8"/>
        <ellipse cx="108" cy="296" rx="13" ry="6" fill="#131320" stroke="#252535" strokeWidth="0.8"/>

        {side==="front"?(
          <g>
            <M muscle="胸大肌" d="M57 52 L79 63 L79 89 L57 85 Z" cx="67" cy="70" label="胸"/>
            <M muscle="胸大肌" d="M103 52 L81 63 L81 89 L103 85 Z" cx="92" cy="70" label=""/>
            <M muscle="三角肌前束" isEllipse cx="50" cy="60" rx="8" ry="10" label="前"/>
            <M muscle="三角肌前束" isEllipse cx="110" cy="60" rx="8" ry="10" label=""/>
            <M muscle="三角肌侧束" isEllipse cx="44" cy="72" rx="5" ry="8" label=""/>
            <M muscle="三角肌侧束" isEllipse cx="116" cy="72" rx="5" ry="8" label=""/>
            <M muscle="肱二头肌" d="M38 67 L50 70 L50 102 L38 100 Z" cx="44" cy="84" label="二"/>
            <M muscle="肱二头肌" d="M110 70 L122 67 L122 100 L110 102 Z" cx="116" cy="84" label=""/>
            <M muscle="肱三头肌" isEllipse cx="41" cy="90" rx="3" ry="10" label=""/>
            <M muscle="肱三头肌" isEllipse cx="119" cy="90" rx="3" ry="10" label=""/>
            <M muscle="核心" d="M64 91 L96 91 L96 156 L64 156 Z" cx="80" cy="123" label="腹"/>
            <M muscle="腹直肌" d="M64 91 L80 91 L80 156 L64 156 Z" cx="72" cy="123" label=""/>
            <M muscle="腹斜肌" d="M57 91 L64 91 L64 150 L52 150 Z" cx="58" cy="120" label=""/>
            <M muscle="腹斜肌" d="M96 91 L103 91 L108 150 L96 150 Z" cx="102" cy="120" label=""/>
            <M muscle="股四头肌" d="M49 178 L70 178 L69 243 L46 243 Z" cx="58" cy="210" label="股四"/>
            <M muscle="股四头肌" d="M90 178 L111 178 L114 243 L91 243 Z" cx="102" cy="210" label=""/>
            <M muscle="内收肌" d="M70 180 L80 180 L80 232 L68 232 Z" cx="74" cy="206" label=""/>
            <M muscle="内收肌" d="M80 180 L90 180 L92 232 L80 232 Z" cx="86" cy="206" label=""/>
            <M muscle="小腿三头肌" d="M42 250 L64 250 L63 287 L43 287 Z" cx="53" cy="269" label="腿"/>
            <M muscle="小腿三头肌" d="M96 250 L118 250 L117 287 L97 287 Z" cx="107" cy="269" label=""/>
          </g>
        ):(
          <g>
            <M muscle="斜方肌" d="M64 48 L96 48 L96 76 L80 81 L64 76 Z" cx="80" cy="64" label="斜方"/>
            <M muscle="背阔肌" d="M57 60 L79 66 L79 132 L52 122 Z" cx="64" cy="94" label="背阔"/>
            <M muscle="背阔肌" d="M103 60 L81 66 L81 132 L108 122 Z" cx="96" cy="94" label=""/>
            <M muscle="菱形肌" d="M68 78 L92 78 L90 112 L70 112 Z" cx="80" cy="95" label="菱"/>
            <M muscle="竖脊肌" d="M72 110 L80 110 L80 156 L72 156 Z" cx="76" cy="133" label="竖"/>
            <M muscle="竖脊肌" d="M80 110 L88 110 L88 156 L80 156 Z" cx="84" cy="133" label=""/>
            <M muscle="三角肌后束" isEllipse cx="50" cy="64" rx="8" ry="10" label="后"/>
            <M muscle="三角肌后束" isEllipse cx="110" cy="64" rx="8" ry="10" label=""/>
            <M muscle="肱三头肌" d="M38 67 L50 70 L50 107 L38 105 Z" cx="44" cy="87" label="三"/>
            <M muscle="肱三头肌" d="M110 70 L122 67 L122 105 L110 107 Z" cx="116" cy="87" label=""/>
            <M muscle="臀大肌" d="M48 160 L80 165 L112 160 L110 188 L80 192 L50 188 Z" cx="80" cy="176" label="臀"/>
            <M muscle="臀中肌" d="M48 150 L80 154 L112 150 L112 162 L80 166 L48 162 Z" cx="80" cy="158" label=""/>
            <M muscle="腘绳肌" d="M49 188 L70 188 L69 244 L46 244 Z" cx="58" cy="216" label="腘绳"/>
            <M muscle="腘绳肌" d="M90 188 L111 188 L114 244 L91 244 Z" cx="102" cy="216" label=""/>
            <M muscle="小腿三头肌" d="M42 250 L64 250 L63 287 L43 287 Z" cx="53" cy="269" label="腿"/>
            <M muscle="小腿三头肌" d="M96 250 L118 250 L117 287 L97 287 Z" cx="107" cy="269" label=""/>
          </g>
        )}
      </svg>
      {hovered&&<div style={{fontSize:10,color:"#4D9FFF",background:"#4D9FFF12",padding:"3px 10px",borderRadius:100,border:"1px solid #4D9FFF22"}}>{hovered}{primary.includes(hovered)?" · 主要发力":secondary.includes(hovered)?" · 协同发力":stabilizer.includes(hovered)?" · 稳定辅助":""}</div>}
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
const TABS_MAIN = ["动作库","训练日志","身体状态"];

export default function App() {
  const [mainTab, setMainTab] = useState("动作库");
  const [selectedCat, setSelectedCat] = useState("全部");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [detailTab, setDetailTab] = useState("muscles");
  const [aiMessages, setAiMessages] = useState([]);
  const [aiInput, setAiInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [logs, setLogs] = useState([]);
  const [bodyState, setBodyState] = useState({ sleep:7, stress:3, mood:7, nutrition:7, hydration:7, note:"" });
  const [logForm, setLogForm] = useState({ date: new Date().toISOString().split("T")[0], exercises:[], sets:"", weight:"", notes:"", rpe:"5" });
  const [logExerciseSearch, setLogExerciseSearch] = useState("");
  const [savedBodyStates, setSavedBodyStates] = useState([]);
  const chatEndRef = useRef(null);
  const [animIn, setAnimIn] = useState(false);

  const ex = selected ? EXERCISES[selected] : null;
  const allActive = ex ? [...ex.primary, ...ex.secondary, ...ex.stabilizer] : [];

  // Load from storage
  useEffect(()=>{
    (async()=>{
      try {
        const l = await window.storage.get("training_logs");
        if(l) setLogs(JSON.parse(l.value));
      } catch{}
      try {
        const b = await window.storage.get("body_states");
        if(b) setSavedBodyStates(JSON.parse(b.value));
      } catch{}
    })();
  },[]);

  useEffect(()=>{ setAnimIn(false); if(selected) setTimeout(()=>setAnimIn(true),40); },[selected]);
  useEffect(()=>{ chatEndRef.current?.scrollIntoView({behavior:"smooth"}); },[aiMessages]);

  const saveLog = async () => {
    if(!logForm.exercises.length) return;
    const newLog = { id: Date.now(), ...logForm };
    const updated = [newLog, ...logs].slice(0,100);
    setLogs(updated);
    try { await window.storage.set("training_logs", JSON.stringify(updated)); } catch{}
    setLogForm({ date: new Date().toISOString().split("T")[0], exercises:[], sets:"", weight:"", notes:"", rpe:"5" });
  };

  const saveBodyState = async () => {
    const entry = { ...bodyState, timestamp: Date.now(), date: new Date().toISOString().split("T")[0] };
    const updated = [entry, ...savedBodyStates].slice(0,60);
    setSavedBodyStates(updated);
    try { await window.storage.set("body_states", JSON.stringify(updated)); } catch{}
  };

  const sendMessage = async () => {
    if(!aiInput.trim()||aiLoading) return;
    const msg = aiInput.trim();
    setAiInput("");
    setAiMessages(m=>[...m,{role:"user",content:msg}]);
    setAiLoading(true);

    const recentLogs = logs.slice(0,5).map(l=>`${l.date}: ${l.exercises.join(",")} RPE${l.rpe}`).join("; ");
    const latestState = savedBodyStates[0];
    const inflam = latestState ? calcInflammationScore(latestState, logs) : null;

    const context = [
      selected ? `当前动作：${selected}（${ex.en}），主要肌群：${ex.primary.join("、")}` : "",
      recentLogs ? `近期训练记录：${recentLogs}` : "",
      inflam ? `当前身体炎症评估：${inflam.score}分（${inflam.level}），${inflam.recommendation}` : "",
      latestState ? `睡眠${latestState.sleep}/10，压力${latestState.stress}/10，情绪${latestState.mood}/10` : "",
    ].filter(Boolean).join("\n");

    try {
      // API key: set REACT_APP_ANTHROPIC_API_KEY in .env or Vercel/Netlify env vars
      const apiKey = process.env.REACT_APP_ANTHROPIC_API_KEY || "";
      const res = await fetch("https://api.anthropic.com/v1/messages",{
        method:"POST",
        headers:{"Content-Type":"application/json", ...(apiKey ? {"x-api-key": apiKey, "anthropic-version": "2023-06-01"} : {})},
        body: JSON.stringify({
          model:"claude-sonnet-4-20250514",
          max_tokens:1000,
          system: EXPERT_SYSTEM_PROMPT + (context ? `\n\n【用户当前上下文】\n${context}` : ""),
          messages:[...aiMessages.map(m=>({role:m.role,content:m.content})),{role:"user",content:msg}],
        }),
      });
      const data = await res.json();
      setAiMessages(m=>[...m,{role:"assistant",content:data.content?.[0]?.text||"暂时无法回答。"}]);
    } catch {
      setAiMessages(m=>[...m,{role:"assistant",content:"网络异常，请稍后重试。"}]);
    }
    setAiLoading(false);
  };

  const filteredEx = Object.keys(EXERCISES).filter(e=>{
    const ex = EXERCISES[e];
    return (selectedCat==="全部"||ex.cat===selectedCat) && (!query||e.includes(query)||ex.en.toLowerCase().includes(query.toLowerCase()));
  });

  const inflammation = savedBodyStates[0] ? calcInflammationScore(savedBodyStates[0], logs) : null;

  // Recovery calendar: which muscles are recovering
  const getRecoveryStatus = () => {
    const status = {};
    logs.forEach(log => {
      const daysDiff = (Date.now() - new Date(log.date).getTime()) / 86400000;
      log.exercises.forEach(exName => {
        const exData = EXERCISES[exName];
        if(!exData) return;
        const recDays = exData.rec;
        if(daysDiff < recDays) {
          const pct = daysDiff / recDays;
          const muscles = [...exData.primary, ...exData.secondary];
          muscles.forEach(m => {
            if(!status[m] || status[m].pct < pct) {
              status[m] = { pct, daysLeft: Math.ceil(recDays - daysDiff), fromExercise: exName, recDays };
            }
          });
        }
      });
    });
    return status;
  };
  const recoveryStatus = getRecoveryStatus();

  const Slider = ({label, value, onChange, color="#4D9FFF"}) => (
    <div style={{marginBottom:14}}>
      <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
        <span style={{fontSize:12,color:"#888"}}>{label}</span>
        <span style={{fontSize:13,fontWeight:700,color}}>{value}/10</span>
      </div>
      <div style={{position:"relative",height:6,background:"#1E1E2A",borderRadius:3}}>
        <div style={{position:"absolute",left:0,top:0,height:"100%",width:`${value*10}%`,background:color,borderRadius:3,transition:"width 0.2s"}}/>
        <input type="range" min="1" max="10" value={value} onChange={e=>onChange(Number(e.target.value))} style={{position:"absolute",inset:0,width:"100%",opacity:0,cursor:"pointer",height:"100%"}}/>
      </div>
    </div>
  );

  return (
    <div style={{minHeight:"100vh",background:"#0A0A0F",fontFamily:"'Noto Sans SC','PingFang SC',sans-serif",color:"#E8E8F0",display:"flex",flexDirection:"column"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Noto+Sans+SC:wght@300;400;500;700&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        ::-webkit-scrollbar{width:3px}::-webkit-scrollbar-track{background:#0A0A0F}::-webkit-scrollbar-thumb{background:#2A2A3A;border-radius:2px}
        .inp{background:#16161F;border:1px solid #2A2A3A;color:#E8E8F0;padding:8px 12px;border-radius:8px;font-size:13px;font-family:inherit;outline:none;transition:border-color 0.2s;width:100%}
        .inp:focus{border-color:#4D9FFF}
        .srch{background:#16161F;border:1px solid #2A2A3A;color:#E8E8F0;padding:7px 12px 7px 34px;border-radius:100px;font-size:12px;font-family:inherit;outline:none;transition:all 0.2s;width:100%}
        .srch:focus{border-color:#4D9FFF}
        .btn-p{background:#4D9FFF;border:none;color:#fff;padding:8px 16px;border-radius:8px;cursor:pointer;font-size:12px;font-family:inherit;transition:background 0.2s}
        .btn-p:hover{background:#3A8AFF}.btn-p:disabled{background:#2A2A3A;color:#555;cursor:not-allowed}
        .btn-s{background:transparent;border:1px solid #2A2A3A;color:#888;padding:7px 14px;border-radius:8px;cursor:pointer;font-size:12px;font-family:inherit;transition:all 0.15s}
        .btn-s:hover{border-color:#4A4A5A;color:#C0C0D0}
        .mtab{padding:8px 16px;background:transparent;border:none;color:#555;cursor:pointer;font-size:12px;border-bottom:2px solid transparent;transition:all 0.2s;font-family:inherit}
        .mtab.on{color:#4D9FFF;border-bottom-color:#4D9FFF}
        .dtab{padding:7px 14px;background:transparent;border:none;color:#555;cursor:pointer;font-size:11px;border-bottom:2px solid transparent;transition:all 0.2s;font-family:inherit}
        .dtab.on{color:#4D9FFF;border-bottom-color:#4D9FFF}
        .ex-item{padding:9px 11px;border-radius:9px;cursor:pointer;transition:all 0.12s;border:1px solid transparent}
        .ex-item:hover{background:#16161F;border-color:#252535}
        .ex-item.act{background:#1A1A2A;border-color:#2A2A3A}
        .card{background:#16161F;border:1px solid #2A2A3A;border-radius:12px;padding:16px}
        .mtag{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:100px;font-size:11px;margin:3px}
        .bubble-u{background:#4D9FFF18;border:1px solid #4D9FFF33;border-radius:12px 12px 2px 12px;padding:8px 12px;font-size:13px;line-height:1.65;max-width:83%;margin-left:auto}
        .bubble-a{background:#1A1A2A;border:1px solid #2A2A3A;border-radius:12px 12px 12px 2px;padding:8px 12px;font-size:13px;line-height:1.65;max-width:88%;white-space:pre-wrap}
        .log-item{background:#16161F;border:1px solid #2A2A3A;border-radius:10px;padding:12px;margin-bottom:8px}
        .fade-in{opacity:0;transform:translateY(8px);transition:all 0.28s ease}
        .fade-in.in{opacity:1;transform:translateY(0)}
        @keyframes blink{0%,100%{opacity:0.25}50%{opacity:1}}
        .dot{animation:blink 1.3s infinite}.dot:nth-child(2){animation-delay:0.2s}.dot:nth-child(3){animation-delay:0.4s}
        .rec-bar{height:6px;background:#1E1E2A;border-radius:3px;overflow:hidden;margin-top:4px}
        .ex-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:100px;background:#4D9FFF18;border:1px solid #4D9FFF33;color:#4D9FFF;font-size:11px;margin:2px;cursor:pointer}
        .ex-chip:hover{background:#4D9FFF28}
      `}</style>

      {/* ── HEADER ─── */}
      <header style={{padding:"12px 20px",borderBottom:"1px solid #1A1A2A",display:"flex",alignItems:"center",justifyContent:"space-between",position:"sticky",top:0,background:"#0A0A0Fee",backdropFilter:"blur(14px)",zIndex:100}}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <div style={{width:30,height:30,background:"linear-gradient(135deg,#4D9FFF,#7B4DFF)",borderRadius:8,display:"flex",alignItems:"center",justifyContent:"center",fontSize:15}}>💪</div>
          <div>
            <div style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:18,letterSpacing:2,color:"#fff"}}>MUSCLEMAP</div>
            <div style={{fontSize:9,color:"#3A3A5A",letterSpacing:1}}>EVIDENCE-BASED FITNESS GUIDE</div>
          </div>
        </div>
        <div style={{display:"flex",gap:8,alignItems:"center"}}>
          {inflammation&&(
            <div style={{fontSize:11,color:inflammation.color,background:inflammation.color+"15",padding:"3px 10px",borderRadius:100,border:`1px solid ${inflammation.color}30`}}>
              炎症指数 {inflammation.score} · {inflammation.level}
            </div>
          )}
          <div style={{fontSize:10,color:"#3A3A5A"}}>{Object.keys(EXERCISES).length}个动作</div>
        </div>
      </header>

      {/* ── MAIN TABS ─── */}
      <div style={{display:"flex",borderBottom:"1px solid #1A1A2A",padding:"0 20px",background:"#0A0A0F",flexShrink:0}}>
        {TABS_MAIN.map(t=>(
          <button key={t} className={`mtab ${mainTab===t?"on":""}`} onClick={()=>setMainTab(t)}>{t}</button>
        ))}
      </div>

      <div style={{display:"flex",flex:1,overflow:"hidden",height:"calc(100vh - 90px)"}}>

        {/* ══════════════ TAB: 动作库 ══════════════ */}
        {mainTab==="动作库"&&(
          <>
            {/* Left */}
            <div style={{width:230,borderRight:"1px solid #1A1A2A",display:"flex",flexDirection:"column",flexShrink:0}}>
              <div style={{padding:"10px 10px 8px",borderBottom:"1px solid #1A1A2A"}}>
                <div style={{position:"relative",marginBottom:7}}>
                  <span style={{position:"absolute",left:10,top:"50%",transform:"translateY(-50%)",color:"#444",fontSize:12}}>🔍</span>
                  <input className="srch" placeholder="搜索动作..." value={query} onChange={e=>setQuery(e.target.value)}/>
                </div>
                <div style={{display:"flex",gap:4,overflowX:"auto",paddingBottom:2}}>
                  {CATEGORIES.map(c=>(
                    <button key={c} onClick={()=>setSelectedCat(c)} style={{padding:"3px 11px",borderRadius:100,fontSize:10,cursor:"pointer",fontFamily:"inherit",transition:"all 0.15s",border:`1px solid ${selectedCat===c&&c!=="全部"?(CAT_COLORS[c]||"#4D9FFF"):"#2A2A3A"}`,background:selectedCat===c?(c==="全部"?"#4D9FFF22":(CAT_COLORS[c]||"#4D9FFF")+"18"):"transparent",color:selectedCat===c?(c==="全部"?"#4D9FFF":CAT_COLORS[c]||"#4D9FFF"):"#555",whiteSpace:"nowrap"}}>
                      {c}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{flex:1,overflowY:"auto",padding:"7px"}}>
                {filteredEx.map(name=>{
                  const e = EXERCISES[name];
                  const rec = recoveryStatus[e.primary[0]];
                  return (
                    <div key={name} className={`ex-item ${selected===name?"act":""}`} onClick={()=>{setSelected(name);setDetailTab("muscles");}}>
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                        <div style={{fontSize:13,fontWeight:600,color:selected===name?"#fff":"#A0A0C0"}}>{name}</div>
                        <span style={{fontSize:9,color:CAT_COLORS[e.cat]||"#555",background:(CAT_COLORS[e.cat]||"#555")+"15",padding:"2px 6px",borderRadius:100}}>{e.cat}</span>
                      </div>
                      <div style={{fontSize:10,color:"#3A3A5A",marginTop:1}}>{e.en} · {e.rec}天</div>
                      {rec&&<div style={{marginTop:5}}><div style={{fontSize:9,color:"#FF8E53"}}>恢复中 · 还需 {rec.daysLeft} 天</div><div className="rec-bar"><div style={{height:"100%",width:`${rec.pct*100}%`,background:"#FF8E53",borderRadius:3,transition:"width 1s"}}/></div></div>}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Middle: Detail */}
            <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden",borderRight:"1px solid #1A1A2A"}}>
              {!selected?(
                <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:12,color:"#2A2A3A"}}>
                  <div style={{fontSize:48}}>🏋️</div>
                  <div style={{fontSize:15,color:"#444"}}>选择动作开始探索</div>
                  <div style={{display:"flex",gap:5,flexWrap:"wrap",justifyContent:"center",padding:"0 40px",maxWidth:380}}>
                    {Object.keys(EXERCISES).slice(0,8).map(e=>(
                      <button key={e} onClick={()=>setSelected(e)} style={{padding:"5px 12px",borderRadius:100,background:"#16161F",border:"1px solid #2A2A3A",cursor:"pointer",fontSize:11,color:"#6060A0",fontFamily:"inherit"}}>{e}</button>
                    ))}
                  </div>
                </div>
              ):(
                <div className={`fade-in ${animIn?"in":""}`} style={{flex:1,overflowY:"auto",display:"flex",flexDirection:"column"}}>
                  {/* Exercise Header */}
                  <div style={{padding:"18px 22px 14px",borderBottom:"1px solid #1A1A2A",background:"linear-gradient(180deg,#111118 0%,transparent 100%)",flexShrink:0}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
                      <div>
                        <div style={{fontSize:9,color:CAT_COLORS[ex.cat]||"#555",letterSpacing:1.5,marginBottom:2}}>{ex.cat}</div>
                        <div style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:32,letterSpacing:2,color:"#fff",lineHeight:1}}>{selected}</div>
                        <div style={{fontSize:11,color:"#3A3A5A",marginTop:2}}>{ex.en}</div>
                      </div>
                      <div style={{display:"flex",gap:8,alignItems:"flex-start"}}>
                        {/* Video Link */}
                        <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(ex.ytQuery)}`} target="_blank" rel="noreferrer"
                          style={{padding:"6px 12px",borderRadius:8,background:"#FF000018",border:"1px solid #FF000033",color:"#FF4444",fontSize:11,textDecoration:"none",display:"flex",alignItems:"center",gap:5,transition:"all 0.15s",flexShrink:0}}>
                          ▶ 观看教学
                        </a>
                        <div style={{textAlign:"right",flexShrink:0}}>
                          <div style={{fontSize:9,color:"#444",marginBottom:2}}>DOMS峰值</div>
                          <div style={{fontSize:15,fontWeight:700,color:"#FF8E53"}}>{ex.doms}</div>
                          <div style={{fontSize:9,color:"#444",marginTop:1}}>恢复{ex.rec}天</div>
                        </div>
                      </div>
                    </div>
                    <p style={{fontSize:12,color:"#6060A0",lineHeight:1.7,marginTop:10}}>{ex.desc}</p>
                  </div>

                  {/* Detail Tabs */}
                  <div style={{display:"flex",borderBottom:"1px solid #1A1A2A",padding:"0 14px",background:"#0A0A0F",flexShrink:0}}>
                    {[{k:"muscles",l:"肌群图解"},{k:"mechanics",l:"动作要领"},{k:"recovery",l:"恢复方案"}].map(t=>(
                      <button key={t.k} className={`dtab ${detailTab===t.k?"on":""}`} onClick={()=>setDetailTab(t.k)}>{t.l}</button>
                    ))}
                  </div>

                  <div style={{padding:"18px 22px",overflowY:"auto",flex:1}}>
                    {detailTab==="muscles"&&(
                      <div style={{display:"flex",gap:20,flexWrap:"wrap"}}>
                        <div style={{minWidth:160,flex:"0 0 auto"}}>
                          <div style={{fontSize:9,letterSpacing:2,color:"#444",marginBottom:8}}>BODY MAP</div>
                          <BodyMap primary={ex.primary} secondary={ex.secondary} stabilizer={ex.stabilizer}/>
                        </div>
                        <div style={{flex:1,minWidth:180}}>
                          <div style={{fontSize:9,letterSpacing:2,color:"#FF6B6B",marginBottom:7}}>PRIMARY</div>
                          <div style={{marginBottom:12}}>{ex.primary.map(m=><span key={m} className="mtag" style={{background:(MUSCLE_COLORS[m]||"#FF6B6B")+"1A",border:`1px solid ${MUSCLE_COLORS[m]||"#FF6B6B"}33`,color:MUSCLE_COLORS[m]||"#FF6B6B"}}><span style={{width:5,height:5,borderRadius:"50%",background:MUSCLE_COLORS[m]||"#FF6B6B",display:"inline-block"}}/>{m}</span>)}</div>
                          <div style={{fontSize:9,letterSpacing:2,color:"#FFD93D",marginBottom:7}}>SECONDARY</div>
                          <div style={{marginBottom:12}}>{ex.secondary.map(m=><span key={m} className="mtag" style={{background:"#FFD93D18",border:"1px solid #FFD93D33",color:"#FFD93D"}}><span style={{width:5,height:5,borderRadius:"50%",background:"#FFD93D",display:"inline-block"}}/>{m}</span>)}</div>
                          <div style={{fontSize:9,letterSpacing:2,color:"#444",marginBottom:7}}>STABILIZER</div>
                          <div>{ex.stabilizer.map(m=><span key={m} className="mtag" style={{background:"#2A2A3A",border:"1px solid #3A3A4A",color:"#666"}}><span style={{width:5,height:5,borderRadius:"50%",background:"#555",display:"inline-block"}}/>{m}</span>)}</div>
                          {/* DOMS bar */}
                          <div style={{marginTop:18}}>
                            <div style={{fontSize:9,letterSpacing:2,color:"#9B7AFF",marginBottom:8}}>DOMS TIMELINE</div>
                            <div style={{display:"flex",gap:2}}>
                              {["训练日","Day1","Day2","Day3","Day4"].map((d,i)=>{
                                const int=[0.1,0.7,1,0.55,0.15][i];
                                return(<div key={d} style={{flex:1,textAlign:"center"}}><div style={{height:36,background:`rgba(155,122,255,${int*0.45})`,border:`1px solid rgba(155,122,255,${int*0.45})`,borderRadius:4,position:"relative"}}>{int>0.9&&<div style={{position:"absolute",top:-14,left:"50%",transform:"translateX(-50%)",fontSize:7,color:"#9B7AFF",whiteSpace:"nowrap"}}>PEAK</div>}</div><div style={{fontSize:8,color:"#3A3A5A",marginTop:3}}>{d}</div></div>);
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {detailTab==="mechanics"&&(
                      <div style={{display:"flex",flexDirection:"column",gap:14}}>
                        <div className="card">
                          <div style={{fontSize:9,letterSpacing:2,color:"#4D9FFF",marginBottom:9}}>EXECUTION</div>
                          <p style={{fontSize:12,color:"#C0C0D0",lineHeight:1.85}}>{ex.mechanics}</p>
                        </div>
                        <div>
                          <div style={{fontSize:9,letterSpacing:2,color:"#FF6B6B",marginBottom:8}}>COMMON ERRORS</div>
                          {ex.errors.map((e,i)=><div key={i} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 12px",background:"#FF6B6B07",border:"1px solid #FF6B6B1A",borderRadius:8,marginBottom:6,fontSize:12,color:"#B09090"}}><span style={{color:"#FF6B6B"}}>✕</span>{e}</div>)}
                        </div>
                      </div>
                    )}
                    {detailTab==="recovery"&&(
                      <div style={{display:"flex",flexDirection:"column",gap:14}}>
                        <div>
                          <div style={{fontSize:9,letterSpacing:2,color:"#7BFF4D",marginBottom:8}}>STRETCHING</div>
                          {ex.stretches.map((s,i)=><div key={i} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 12px",background:"#7BFF4D07",border:"1px solid #7BFF4D18",borderRadius:8,marginBottom:6,fontSize:12,color:"#90B090"}}><span>🧘</span>{s}</div>)}
                        </div>
                        <div className="card">
                          <div style={{fontSize:9,letterSpacing:2,color:"#FFD93D",marginBottom:9}}>🥗 NUTRITION</div>
                          <p style={{fontSize:12,color:"#B0B080",lineHeight:1.85}}>{ex.nutrition}</p>
                        </div>
                        <div className="card">
                          <div style={{fontSize:9,letterSpacing:2,color:"#FF4444",marginBottom:9}}>▶ 教学视频</div>
                          <p style={{fontSize:12,color:"#888",lineHeight:1.7,marginBottom:10}}>观看专业教学视频，加深动作理解</p>
                          <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(ex.ytQuery)}`} target="_blank" rel="noreferrer"
                            style={{display:"inline-flex",alignItems:"center",gap:6,padding:"8px 16px",borderRadius:8,background:"#FF000018",border:"1px solid #FF000033",color:"#FF5555",fontSize:12,textDecoration:"none"}}>
                            ▶ 在YouTube搜索"{selected}"教学
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Right: AI */}
            <div style={{width:290,display:"flex",flexDirection:"column",flexShrink:0,borderLeft:"1px solid #1A1A2A"}}>
              <div style={{padding:"12px 12px 10px",borderBottom:"1px solid #1A1A2A"}}>
                <div style={{display:"flex",alignItems:"center",gap:7}}>
                  <div style={{width:24,height:24,background:"linear-gradient(135deg,#7B4DFF,#4D9FFF)",borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11}}>✦</div>
                  <div>
                    <div style={{fontSize:11,fontWeight:700}}>Dr. Alex Chen</div>
                    <div style={{fontSize:9,color:"#4D9FFF"}}>● 运动科学博士 · NSCA-CSCS</div>
                  </div>
                </div>
              </div>
              <div style={{flex:1,overflowY:"auto",padding:"10px",display:"flex",flexDirection:"column",gap:8}}>
                {aiMessages.length===0&&(
                  <div style={{color:"#3A3A5A",fontSize:11,textAlign:"center",marginTop:14,lineHeight:1.9}}>
                    <div style={{fontSize:24,marginBottom:8}}>🔬</div>
                    <div style={{color:"#4A4A6A",marginBottom:12,fontSize:12}}>基于循证医学的专业解答</div>
                    <div style={{display:"flex",flexDirection:"column",gap:5}}>
                      {[selected?`${selected}的最佳训练参数？`:"深蹲和腿举哪个增肌效果更好？","DOMS期间继续训练是否有益？","新手蛋白质摄入量推荐？","如何提升训练后恢复速度？"].map(q=>(
                        <button key={q} onClick={()=>setAiInput(q)} style={{background:"#16161F",border:"1px solid #252535",color:"#5050A0",padding:"6px 9px",borderRadius:7,cursor:"pointer",fontSize:10,fontFamily:"inherit",textAlign:"left",transition:"all 0.15s"}}>{q}</button>
                      ))}
                    </div>
                  </div>
                )}
                {aiMessages.map((m,i)=>(
                  <div key={i} style={{display:"flex",flexDirection:"column",alignItems:m.role==="user"?"flex-end":"flex-start"}}>
                    {m.role==="assistant"&&<div style={{fontSize:8,color:"#3A3A5A",marginBottom:2,paddingLeft:2}}>Dr. Alex Chen</div>}
                    <div className={m.role==="user"?"bubble-u":"bubble-a"}>{m.content}</div>
                  </div>
                ))}
                {aiLoading&&<div className="bubble-a" style={{display:"flex",gap:4,alignItems:"center",width:48}}><span className="dot" style={{width:5,height:5,borderRadius:"50%",background:"#555",display:"inline-block"}}/><span className="dot" style={{width:5,height:5,borderRadius:"50%",background:"#555",display:"inline-block"}}/><span className="dot" style={{width:5,height:5,borderRadius:"50%",background:"#555",display:"inline-block"}}/></div>}
                <div ref={chatEndRef}/>
              </div>
              <div style={{padding:"9px 10px",borderTop:"1px solid #1A1A2A"}}>
                {selected&&<div style={{fontSize:9,color:"#4D9FFF",marginBottom:5,padding:"2px 7px",background:"#4D9FFF0D",borderRadius:5}}>📌 {selected} · {ex.cat}</div>}
                <div style={{display:"flex",gap:5}}>
                  <input className="inp" style={{fontSize:12,padding:"8px 10px"}} placeholder="问任何健身/营养问题..." value={aiInput} onChange={e=>setAiInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&sendMessage()}/>
                  <button className="btn-p" onClick={sendMessage} disabled={aiLoading||!aiInput.trim()} style={{padding:"8px 12px",fontSize:12,flexShrink:0}}>发送</button>
                </div>
              </div>
            </div>
          </>
        )}

        {/* ══════════════ TAB: 训练日志 ══════════════ */}
        {mainTab==="训练日志"&&(
          <div style={{flex:1,overflowY:"auto",padding:"20px 24px",display:"flex",gap:20,flexWrap:"wrap",alignItems:"flex-start"}}>
            {/* Log Form */}
            <div style={{flex:"1 1 320px",minWidth:280,maxWidth:460}}>
              <div style={{fontSize:11,color:"#4D9FFF",letterSpacing:1,marginBottom:14}}>记录今日训练</div>
              <div className="card" style={{marginBottom:16}}>
                <div style={{marginBottom:12}}>
                  <div style={{fontSize:10,color:"#555",marginBottom:5}}>训练日期</div>
                  <input type="date" className="inp" value={logForm.date} onChange={e=>setLogForm(f=>({...f,date:e.target.value}))}/>
                </div>
                <div style={{marginBottom:12}}>
                  <div style={{fontSize:10,color:"#555",marginBottom:5}}>搜索并添加动作</div>
                  <input className="inp" style={{marginBottom:8}} placeholder="输入动作名搜索..." value={logExerciseSearch} onChange={e=>setLogExerciseSearch(e.target.value)}/>
                  {logExerciseSearch&&(
                    <div style={{background:"#0A0A0F",border:"1px solid #2A2A3A",borderRadius:8,maxHeight:140,overflowY:"auto"}}>
                      {Object.keys(EXERCISES).filter(e=>e.includes(logExerciseSearch)||EXERCISES[e].en.toLowerCase().includes(logExerciseSearch.toLowerCase())).slice(0,8).map(e=>(
                        <div key={e} onClick={()=>{if(!logForm.exercises.includes(e))setLogForm(f=>({...f,exercises:[...f.exercises,e]}));setLogExerciseSearch("");}} style={{padding:"7px 12px",cursor:"pointer",fontSize:12,color:"#A0A0C0",borderBottom:"1px solid #1A1A2A",transition:"background 0.1s"}} onMouseEnter={e2=>e2.currentTarget.style.background="#1A1A2A"} onMouseLeave={e2=>e2.currentTarget.style.background=""}>
                          {e} <span style={{color:"#444",fontSize:10}}>· {EXERCISES[e].cat}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {logForm.exercises.length>0&&(
                    <div style={{marginTop:8,display:"flex",flexWrap:"wrap"}}>
                      {logForm.exercises.map(e=>(
                        <span key={e} className="ex-chip" onClick={()=>setLogForm(f=>({...f,exercises:f.exercises.filter(x=>x!==e)}))}>
                          {e} <span style={{fontSize:10,color:"#7ABFFF"}}>✕</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginBottom:12}}>
                  <div>
                    <div style={{fontSize:10,color:"#555",marginBottom:4}}>组数</div>
                    <input className="inp" placeholder="4" value={logForm.sets} onChange={e=>setLogForm(f=>({...f,sets:e.target.value}))}/>
                  </div>
                  <div>
                    <div style={{fontSize:10,color:"#555",marginBottom:4}}>重量(kg)</div>
                    <input className="inp" placeholder="60" value={logForm.weight} onChange={e=>setLogForm(f=>({...f,weight:e.target.value}))}/>
                  </div>
                  <div>
                    <div style={{fontSize:10,color:"#555",marginBottom:4}}>RPE (1-10)</div>
                    <input type="number" min="1" max="10" className="inp" value={logForm.rpe} onChange={e=>setLogForm(f=>({...f,rpe:e.target.value}))}/>
                  </div>
                </div>
                <div style={{marginBottom:14}}>
                  <div style={{fontSize:10,color:"#555",marginBottom:4}}>备注</div>
                  <textarea className="inp" rows="2" placeholder="感受、备注..." value={logForm.notes} onChange={e=>setLogForm(f=>({...f,notes:e.target.value}))} style={{resize:"none"}}/>
                </div>
                <button className="btn-p" onClick={saveLog} disabled={!logForm.exercises.length} style={{width:"100%"}}>保存训练记录</button>
              </div>

              {/* Recovery Status */}
              {Object.keys(recoveryStatus).length>0&&(
                <div className="card">
                  <div style={{fontSize:10,color:"#FF8E53",letterSpacing:1,marginBottom:12}}>🔄 当前恢复状态</div>
                  {Object.entries(recoveryStatus).sort((a,b)=>a[1].pct-b[1].pct).map(([muscle,info])=>(
                    <div key={muscle} style={{marginBottom:10}}>
                      <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                        <span style={{fontSize:11,color:"#A0A0C0"}}>{muscle}</span>
                        <span style={{fontSize:10,color:info.pct<0.5?"#FF6B6B":info.pct<0.8?"#FFD93D":"#7BFF4D"}}>还需 {info.daysLeft} 天</span>
                      </div>
                      <div className="rec-bar">
                        <div style={{height:"100%",width:`${info.pct*100}%`,background:info.pct<0.5?"#FF6B6B":info.pct<0.8?"#FFD93D":"#7BFF4D",transition:"width 1s"}}/>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Log History */}
            <div style={{flex:"1 1 280px",minWidth:240}}>
              <div style={{fontSize:11,color:"#9B7AFF",letterSpacing:1,marginBottom:14}}>训练历史</div>
              {logs.length===0?(
                <div style={{color:"#2A2A3A",textAlign:"center",padding:"40px 20px",fontSize:13}}>还没有训练记录<br/><span style={{fontSize:11,color:"#333"}}>完成第一次训练后会显示在这里</span></div>
              ):logs.map(log=>{
                const daysDiff = Math.floor((Date.now()-new Date(log.date).getTime())/86400000);
                const rpeColor = log.rpe>=8?"#FF6B6B":log.rpe>=6?"#FFD93D":"#7BFF4D";
                return (
                  <div key={log.id} className="log-item">
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:7}}>
                      <div>
                        <div style={{fontSize:12,fontWeight:600,color:"#C0C0D0"}}>{log.date}</div>
                        <div style={{fontSize:10,color:"#444"}}>{daysDiff===0?"今天":daysDiff===1?"昨天":`${daysDiff}天前`}</div>
                      </div>
                      <div style={{display:"flex",gap:6}}>
                        {log.rpe&&<span style={{fontSize:10,color:rpeColor,background:rpeColor+"15",padding:"2px 7px",borderRadius:100,border:`1px solid ${rpeColor}22`}}>RPE {log.rpe}</span>}
                        {log.weight&&<span style={{fontSize:10,color:"#4D9FFF",background:"#4D9FFF15",padding:"2px 7px",borderRadius:100}}>{log.weight}kg</span>}
                      </div>
                    </div>
                    <div style={{display:"flex",flexWrap:"wrap",gap:4,marginBottom:log.notes?6:0}}>
                      {log.exercises.map(e=><span key={e} style={{fontSize:10,background:(CAT_COLORS[EXERCISES[e]?.cat]||"#555")+"15",color:CAT_COLORS[EXERCISES[e]?.cat]||"#888",padding:"2px 8px",borderRadius:100}}>{e}</span>)}
                    </div>
                    {log.sets&&<div style={{fontSize:10,color:"#444"}}>{log.sets} 组</div>}
                    {log.notes&&<div style={{fontSize:11,color:"#505070",marginTop:4,fontStyle:"italic"}}>"{log.notes}"</div>}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ══════════════ TAB: 身体状态 ══════════════ */}
        {mainTab==="身体状态"&&(
          <div style={{flex:1,overflowY:"auto",padding:"20px 24px",display:"flex",gap:20,flexWrap:"wrap",alignItems:"flex-start"}}>
            {/* Input Form */}
            <div style={{flex:"1 1 300px",minWidth:260,maxWidth:400}}>
              <div style={{fontSize:11,color:"#4D9FFF",letterSpacing:1,marginBottom:14}}>今日身体状态评估</div>
              <div className="card">
                <Slider label="睡眠质量" value={bodyState.sleep} onChange={v=>setBodyState(s=>({...s,sleep:v}))} color="#9B7AFF"/>
                <Slider label="压力水平（越低越好）" value={bodyState.stress} onChange={v=>setBodyState(s=>({...s,stress:v}))} color="#FF6B6B"/>
                <Slider label="情绪状态" value={bodyState.mood} onChange={v=>setBodyState(s=>({...s,mood:v}))} color="#7BFF4D"/>
                <Slider label="营养摄入" value={bodyState.nutrition} onChange={v=>setBodyState(s=>({...s,nutrition:v}))} color="#FFD93D"/>
                <Slider label="水分摄入" value={bodyState.hydration} onChange={v=>setBodyState(s=>({...s,hydration:v}))} color="#4DFFE0"/>
                <div style={{marginBottom:14}}>
                  <div style={{fontSize:10,color:"#555",marginBottom:5}}>身体感受/备注</div>
                  <textarea className="inp" rows="2" placeholder="今天有肌肉酸痛吗？疲劳感如何？" value={bodyState.note} onChange={e=>setBodyState(s=>({...s,note:e.target.value}))} style={{resize:"none"}}/>
                </div>
                <button className="btn-p" onClick={saveBodyState} style={{width:"100%"}}>保存今日状态</button>
              </div>
            </div>

            {/* Inflammation Assessment */}
            <div style={{flex:"1 1 280px",minWidth:260}}>
              <div style={{fontSize:11,color:"#FF8E53",letterSpacing:1,marginBottom:14}}>🔬 炎症状态评估</div>
              {(() => {
                const inf = calcInflammationScore(bodyState, logs);
                return (
                  <div>
                    {/* Score Display */}
                    <div className="card" style={{marginBottom:14,border:`1px solid ${inf.color}33`}}>
                      <div style={{display:"flex",alignItems:"center",gap:16,marginBottom:14}}>
                        <div style={{width:70,height:70,borderRadius:"50%",border:`3px solid ${inf.color}`,display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",flexShrink:0}}>
                          <div style={{fontSize:22,fontWeight:700,color:inf.color,lineHeight:1}}>{inf.score}</div>
                          <div style={{fontSize:9,color:inf.color}}>/ 100</div>
                        </div>
                        <div>
                          <div style={{fontSize:16,fontWeight:700,color:inf.color,marginBottom:4}}>炎症风险 · {inf.level}</div>
                          <div style={{fontSize:11,color:"#7070A0",lineHeight:1.6}}>{inf.recommendation}</div>
                        </div>
                      </div>
                      <div style={{height:8,background:"#1E1E2A",borderRadius:4,overflow:"hidden"}}>
                        <div style={{height:"100%",width:`${inf.score}%`,background:`linear-gradient(90deg, #7BFF4D, #FFD93D, #FF6B6B)`,borderRadius:4,transition:"width 1s"}}/>
                      </div>
                    </div>

                    {/* Factors */}
                    <div className="card">
                      <div style={{fontSize:9,letterSpacing:2,color:"#555",marginBottom:10}}>影响因素分析</div>
                      {inf.factors.map((f,i)=>(
                        <div key={i} style={{display:"flex",alignItems:"flex-start",gap:8,marginBottom:8}}>
                          <div style={{width:6,height:6,borderRadius:"50%",background:f.impact==="high"?"#FF4444":f.impact==="medium"?"#FF8E53":f.impact==="low"?"#FFD93D":"#7BFF4D",flexShrink:0,marginTop:4}}/>
                          <div>
                            <div style={{fontSize:11,color:f.impact==="none"?"#50A050":"#A0A0C0"}}>{f.label}</div>
                            {f.detail&&<div style={{fontSize:10,color:"#444",marginTop:1,lineHeight:1.5}}>{f.detail}</div>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* History trend */}
            {savedBodyStates.length>1&&(
              <div style={{flex:"1 1 280px",minWidth:260}}>
                <div style={{fontSize:11,color:"#7BFF4D",letterSpacing:1,marginBottom:14}}>📈 近期状态趋势</div>
                <div className="card">
                  {savedBodyStates.slice(0,7).reverse().map((s,i)=>{
                    const inf = calcInflammationScore(s, logs);
                    return (
                      <div key={i} style={{marginBottom:10}}>
                        <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                          <span style={{fontSize:10,color:"#666"}}>{s.date||"未知"}</span>
                          <span style={{fontSize:10,color:inf.color}}>炎症 {inf.score} · {inf.level}</span>
                        </div>
                        <div style={{height:4,background:"#1E1E2A",borderRadius:2,overflow:"hidden"}}>
                          <div style={{height:"100%",width:`${inf.score}%`,background:inf.color,borderRadius:2}}/>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
