// 1. 定義資料集的路徑
const data_url = "spotify_churn_dataset.csv";

// 2. 確定欄位名稱
const COUNTRY_COLUMN = "country";
const SUB_TYPE_COLUMN = "subscription_type";
const CHURN_COLUMN = "is_churned";

// 3. 使用 D3.js 讀取 CSV 檔案
d3.csv(data_url).then(function(data) {

    // --- 數據過濾與聚合步驟 ---
    const aggregated = {}; 
    
    data.forEach(function(d) {
        const country = d[COUNTRY_COLUMN] ? d[COUNTRY_COLUMN].trim() : 'Unknown';
        const sub_type = d[SUB_TYPE_COLUMN] ? d[SUB_TYPE_COLUMN].trim() : 'Unknown';
        const churn = parseInt(d[CHURN_COLUMN]);

        // 數據清洗和過濾
        if (country === 'Unknown' || sub_type === 'Unknown' || isNaN(churn) || churn < 0 || churn > 1) {
            return; 
        }

        const key = `${country}_${sub_type}`; 
        
        if (!aggregated[key]) {
            aggregated[key] = { count: 0, total_churn: 0, country: country, sub_type: sub_type };
        }
        
        aggregated[key].count += 1;
        aggregated[key].total_churn += churn;
    });

    // --- 計算流失率並重塑數據格式 ---
    const finalData = [];
    const countrySet = new Set();
    const subTypeSet = new Set();
    
    for (const key in aggregated) {
        const item = aggregated[key];
        // 確保樣本數足夠 (例如至少 10 人)
        if (item.count >= 10) { 
            item.churn_rate = (item.total_churn / item.count) * 100;
            finalData.push(item);
            countrySet.add(item.country);
            subTypeSet.add(item.sub_type);
        }
    }
    
    // 準備 Heatmap 需要的 X/Y 軸標籤和 Z 軸數據
    const countries = Array.from(countrySet).sort();
    const subTypes = Array.from(subTypeSet).sort(); 
    
    // Z 軸 (流失率) 矩陣，初始化為 NaN
    const zData = Array(countries.length).fill(0).map(() => Array(subTypes.length).fill(NaN));
    const textData = Array(countries.length).fill(0).map(() => Array(subTypes.length).fill(''));


    // 填入流失率數據到矩陣
    let maxChurn = 0;
    finalData.forEach(item => {
        const row = countries.indexOf(item.country);
        const col = subTypes.indexOf(item.sub_type);
        
        if (row !== -1 && col !== -1) {
            zData[row][col] = item.churn_rate;
            // 文本標籤保留兩位小數
            textData[row][col] = `${item.churn_rate.toFixed(1)}%`; 
            if (item.churn_rate > maxChurn) {
                maxChurn = item.churn_rate;
            }
        }
    });


    // --- 準備 Plotly 繪圖數據格式 (Trace) ---
    const trace = {
        z: zData, // Z 軸數據
        x: subTypes, // X 軸標籤 (方案)
        y: countries, // Y 軸標籤 (國家)
        type: 'heatmap',
        hoverongaps: false,
        text: textData,
        textfont: { color: 'white', size: 10 },
        hovertemplate: '<b>國家: %{y}</b><br><b>方案: %{x}</b><br>流失率: %{z:.1f}%<extra></extra>',
        colorscale: [
            ['0.0', 'rgba(50, 50, 150, 1.0)'], // 低流失率：深藍色/紫色 (冷色調)
            ['0.5', 'rgba(255, 200, 50, 1.0)'], // 中間值：黃色
            ['1.0', 'rgba(255, 0, 0, 1.0)'] // 高流失率：亮紅色 (熱色調)
        ],
        showscale: true
    };

    // 4. 設定圖表佈局 (Layout)
    var layout = {
        title: {
            text: '各國訂閱方案流失率分析',
            font: { size: 18 }
        },
        xaxis: {
            title: { text: '訂閱方案 (Subscription Type)', size: 14 }
        },
        yaxis: {
            title: { text: '國家/地區 (Country)', size: 14 }
        },
        annotations: [], // 準備用來添加每個方塊中的文本 (流失率數字)
        margin: { t: 80, l: 80, r: 80, b: 60 },
        width: 800,
        height: 600
    };
    
    // 遍歷 Z 軸數據，為每個方塊添加文本註釋 (流失率百分比)
    for (let i = 0; i < countries.length; i++) {
        for (let j = 0; j < subTypes.length; j++) {
            if (!isNaN(zData[i][j])) {
                 const text_color = (zData[i][j] > maxChurn * 0.6) ? 'white' : 'black'; // 高流失率用白色字
                var result = {
                    xref: 'x1',
                    yref: 'y1',
                    x: subTypes[j],
                    y: countries[i],
                    text: textData[i][j],
                    font: {
                        color: text_color
                    },
                    showarrow: false
                };
                layout.annotations.push(result);
            }
        }
    }

    // 5. 繪製圖表
    Plotly.newPlot('myDiv', [trace], layout);

    console.log("國家 vs. 方案流失率熱力圖繪製完成。");

}).catch(function(error) {
    console.error("讀取 CSV 檔案或繪圖時發生錯誤：", error);
    document.getElementById('myDiv').innerHTML = `<h2>繪圖發生錯誤：請檢查 Console 了解詳情。</h2><p>${error.message}</p>`;
});