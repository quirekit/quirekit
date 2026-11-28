import type { DrawingShapeCatalogGroup } from "./types";

/** Complete localized shape catalog shared by editor products; preset names remain the identity authority. */
export const drawingShapeCatalog = [
  { id: "lines", label: ["线条", "Lines"], items: [
    ["line", "直线", "Line"], ["lineInv", "反向直线", "Inverse line"],
    ["straightConnector1", "直线连接符", "Straight connector"],
    ["bentConnector2", "肘形连接符", "Elbow connector"], ["bentConnector3", "双折线连接符", "Double elbow connector"],
    ["bentConnector4", "三折线连接符", "Triple elbow connector"], ["bentConnector5", "四折线连接符", "Quadruple elbow connector"],
    ["curvedConnector2", "曲线连接符", "Curved connector"], ["curvedConnector3", "双曲线连接符", "Double curved connector"],
    ["curvedConnector4", "三曲线连接符", "Triple curved connector"], ["curvedConnector5", "四曲线连接符", "Quadruple curved connector"]
  ] },
  { id: "rectangles", label: ["矩形", "Rectangles"], items: [
    ["rect", "矩形", "Rectangle"], ["roundRect", "圆角矩形", "Rounded rectangle"],
    ["snip1Rect", "单剪角矩形", "Single snipped corner rectangle"], ["snip2SameRect", "同侧剪角矩形", "Same-side snipped corners rectangle"],
    ["snip2DiagRect", "对角剪角矩形", "Diagonal snipped corners rectangle"], ["snipRoundRect", "剪角圆角矩形", "Snipped and rounded rectangle"],
    ["round1Rect", "单圆角矩形", "Single rounded corner rectangle"], ["round2SameRect", "同侧圆角矩形", "Same-side rounded corners rectangle"],
    ["round2DiagRect", "对角圆角矩形", "Diagonal rounded corners rectangle"]
  ] },
  { id: "basic", label: ["基本形状", "Basic shapes"], items: [
    ["ellipse", "椭圆", "Ellipse"], ["triangle", "三角形", "Triangle"], ["rtTriangle", "直角三角形", "Right triangle"],
    ["parallelogram", "平行四边形", "Parallelogram"], ["trapezoid", "梯形", "Trapezoid"],
    ["nonIsoscelesTrapezoid", "不等腰梯形", "Non-isosceles trapezoid"], ["diamond", "菱形", "Diamond"],
    ["pentagon", "五边形", "Pentagon"], ["hexagon", "六边形", "Hexagon"], ["heptagon", "七边形", "Heptagon"],
    ["octagon", "八边形", "Octagon"], ["decagon", "十边形", "Decagon"], ["dodecagon", "十二边形", "Dodecagon"],
    ["pie", "饼形", "Pie"], ["pieWedge", "扇形", "Pie wedge"], ["chord", "弦形", "Chord"], ["teardrop", "泪滴形", "Teardrop"],
    ["frame", "框架", "Frame"], ["halfFrame", "半框", "Half frame"], ["corner", "直角", "Corner"],
    ["diagStripe", "斜纹", "Diagonal stripe"], ["plus", "十字形", "Cross"], ["plaque", "缺角矩形", "Plaque"],
    ["can", "圆柱体", "Cylinder"], ["cube", "立方体", "Cube"], ["bevel", "棱台", "Bevel"],
    ["donut", "空心圆", "Donut"], ["noSmoking", "禁止符", "No symbol"], ["blockArc", "空心弧", "Block arc"],
    ["foldedCorner", "折角", "Folded corner"], ["smileyFace", "笑脸", "Smiley face"], ["heart", "心形", "Heart"],
    ["lightningBolt", "闪电", "Lightning bolt"], ["sun", "太阳", "Sun"], ["moon", "月亮", "Moon"], ["cloud", "云", "Cloud"],
    ["arc", "弧线", "Arc"], ["bracketPair", "双中括号", "Bracket pair"], ["bracePair", "双大括号", "Brace pair"],
    ["leftBracket", "左中括号", "Left bracket"], ["rightBracket", "右中括号", "Right bracket"],
    ["leftBrace", "左大括号", "Left brace"], ["rightBrace", "右大括号", "Right brace"],
    ["gear6", "六齿齿轮", "Six-tooth gear"], ["gear9", "九齿齿轮", "Nine-tooth gear"],
    ["funnel", "漏斗", "Funnel"], ["cornerTabs", "角标", "Corner tabs"], ["squareTabs", "方形标签", "Square tabs"],
    ["plaqueTabs", "缺角标签", "Plaque tabs"], ["chartPlus", "图表加号", "Chart plus"],
    ["chartStar", "图表星号", "Chart star"], ["chartX", "图表叉号", "Chart X"]
  ] },
  { id: "arrows", label: ["箭头总汇", "Block arrows"], items: [
    ["rightArrow", "右箭头", "Right arrow"], ["leftArrow", "左箭头", "Left arrow"],
    ["upArrow", "上箭头", "Up arrow"], ["downArrow", "下箭头", "Down arrow"],
    ["leftRightArrow", "左右箭头", "Left-right arrow"], ["upDownArrow", "上下箭头", "Up-down arrow"],
    ["quadArrow", "十字箭头", "Quad arrow"], ["leftRightUpArrow", "丁字箭头", "Left-right-up arrow"],
    ["bentArrow", "直角箭头", "Bent arrow"], ["uturnArrow", "回转箭头", "U-turn arrow"],
    ["leftUpArrow", "左上箭头", "Left-up arrow"], ["bentUpArrow", "上弯箭头", "Bent-up arrow"],
    ["curvedRightArrow", "右弧形箭头", "Curved right arrow"], ["curvedLeftArrow", "左弧形箭头", "Curved left arrow"],
    ["curvedUpArrow", "上弧形箭头", "Curved up arrow"], ["curvedDownArrow", "下弧形箭头", "Curved down arrow"],
    ["stripedRightArrow", "虚尾箭头", "Striped right arrow"], ["notchedRightArrow", "燕尾箭头", "Notched right arrow"],
    ["homePlate", "五边形箭头", "Pentagon arrow"], ["chevron", "燕尾形", "Chevron"],
    ["rightArrowCallout", "右箭头标注", "Right arrow callout"], ["leftArrowCallout", "左箭头标注", "Left arrow callout"],
    ["upArrowCallout", "上箭头标注", "Up arrow callout"], ["downArrowCallout", "下箭头标注", "Down arrow callout"],
    ["leftRightArrowCallout", "左右箭头标注", "Left-right arrow callout"], ["upDownArrowCallout", "上下箭头标注", "Up-down arrow callout"],
    ["quadArrowCallout", "十字箭头标注", "Quad arrow callout"], ["circularArrow", "环形箭头", "Circular arrow"],
    ["leftCircularArrow", "左环形箭头", "Left circular arrow"], ["leftRightCircularArrow", "双向环形箭头", "Left-right circular arrow"],
    ["swooshArrow", "飞掠箭头", "Swoosh arrow"]
  ] },
  { id: "math", label: ["公式形状", "Equation shapes"], items: [
    ["mathPlus", "加号", "Plus"], ["mathMinus", "减号", "Minus"], ["mathMultiply", "乘号", "Multiply"],
    ["mathDivide", "除号", "Divide"], ["mathEqual", "等号", "Equal"], ["mathNotEqual", "不等号", "Not equal"]
  ] },
  { id: "flowchart", label: ["流程图", "Flowchart"], items: [
    ["flowChartProcess", "流程：过程", "Process"], ["flowChartAlternateProcess", "流程：替代过程", "Alternate process"],
    ["flowChartDecision", "流程：决策", "Decision"], ["flowChartInputOutput", "流程：数据", "Data"],
    ["flowChartPredefinedProcess", "流程：预定义过程", "Predefined process"], ["flowChartInternalStorage", "流程：内部存储", "Internal storage"],
    ["flowChartDocument", "流程：文档", "Document"], ["flowChartMultidocument", "流程：多文档", "Multiple documents"],
    ["flowChartTerminator", "流程：终止", "Terminator"], ["flowChartPreparation", "流程：准备", "Preparation"],
    ["flowChartManualInput", "流程：手动输入", "Manual input"], ["flowChartManualOperation", "流程：手动操作", "Manual operation"],
    ["flowChartConnector", "流程：连接符", "Connector"], ["flowChartOffpageConnector", "流程：离页连接符", "Off-page connector"],
    ["flowChartPunchedCard", "流程：卡片", "Punched card"], ["flowChartPunchedTape", "流程：纸带", "Punched tape"],
    ["flowChartSummingJunction", "流程：汇总连接", "Summing junction"], ["flowChartOr", "流程：或", "Or"],
    ["flowChartCollate", "流程：对照", "Collate"], ["flowChartSort", "流程：排序", "Sort"],
    ["flowChartExtract", "流程：摘录", "Extract"], ["flowChartMerge", "流程：合并", "Merge"],
    ["flowChartOnlineStorage", "流程：存储数据", "Stored data"], ["flowChartDelay", "流程：延迟", "Delay"],
    ["flowChartMagneticTape", "流程：顺序访问存储", "Sequential access storage"],
    ["flowChartMagneticDisk", "流程：磁盘", "Magnetic disk"], ["flowChartMagneticDrum", "流程：直接访问存储", "Direct access storage"],
    ["flowChartDisplay", "流程：显示", "Display"], ["flowChartOfflineStorage", "流程：离线存储", "Offline storage"]
  ] },
  { id: "stars", label: ["星与旗帜", "Stars and banners"], items: [
    ["irregularSeal1", "爆炸形 1", "Explosion 1"], ["irregularSeal2", "爆炸形 2", "Explosion 2"],
    ["star4", "四角星", "Four-point star"], ["star5", "五角星", "Five-point star"], ["star6", "六角星", "Six-point star"],
    ["star7", "七角星", "Seven-point star"], ["star8", "八角星", "Eight-point star"], ["star10", "十角星", "Ten-point star"],
    ["star12", "十二角星", "Twelve-point star"], ["star16", "十六角星", "Sixteen-point star"],
    ["star24", "二十四角星", "Twenty-four-point star"], ["star32", "三十二角星", "Thirty-two-point star"],
    ["ribbon", "上凸带形", "Up ribbon"], ["ribbon2", "下凸带形", "Down ribbon"],
    ["ellipseRibbon", "上凸弯带形", "Curved up ribbon"], ["ellipseRibbon2", "下凸弯带形", "Curved down ribbon"],
    ["leftRightRibbon", "双向带形", "Left-right ribbon"], ["verticalScroll", "竖卷轴", "Vertical scroll"],
    ["horizontalScroll", "横卷轴", "Horizontal scroll"], ["wave", "波形", "Wave"], ["doubleWave", "双波形", "Double wave"]
  ] },
  { id: "callouts", label: ["标注", "Callouts"], items: [
    ["wedgeRectCallout", "矩形标注", "Rectangular callout"], ["wedgeRoundRectCallout", "圆角矩形标注", "Rounded rectangular callout"],
    ["wedgeEllipseCallout", "椭圆标注", "Oval callout"], ["cloudCallout", "云形标注", "Cloud callout"],
    ["callout1", "直线标注", "Line callout"], ["callout2", "折线标注", "Elbow callout"], ["callout3", "双折线标注", "Double elbow callout"],
    ["accentCallout1", "带强调线标注", "Accent line callout"], ["accentCallout2", "带强调线折线标注", "Accent elbow callout"],
    ["accentCallout3", "带强调线双折线标注", "Accent double elbow callout"],
    ["borderCallout1", "带边框标注", "Bordered line callout"], ["borderCallout2", "带边框折线标注", "Bordered elbow callout"],
    ["borderCallout3", "带边框双折线标注", "Bordered double elbow callout"],
    ["accentBorderCallout1", "带边框与强调线标注", "Bordered accent callout"],
    ["accentBorderCallout2", "带边框与强调线折线标注", "Bordered accent elbow callout"],
    ["accentBorderCallout3", "带边框与强调线双折线标注", "Bordered accent double elbow callout"]
  ] },
  { id: "buttons", label: ["动作按钮", "Action buttons"], items: [
    ["actionButtonBackPrevious", "后退按钮", "Back button"], ["actionButtonForwardNext", "前进按钮", "Forward button"],
    ["actionButtonBeginning", "起始按钮", "Beginning button"], ["actionButtonEnd", "结束按钮", "End button"],
    ["actionButtonHome", "主页按钮", "Home button"], ["actionButtonInformation", "信息按钮", "Information button"],
    ["actionButtonReturn", "返回按钮", "Return button"], ["actionButtonMovie", "影片按钮", "Movie button"],
    ["actionButtonDocument", "文档按钮", "Document button"], ["actionButtonSound", "声音按钮", "Sound button"],
    ["actionButtonHelp", "帮助按钮", "Help button"], ["actionButtonBlank", "空白按钮", "Blank button"]
  ] }
] as const satisfies readonly DrawingShapeCatalogGroup[];
