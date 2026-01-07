// const express = require("express");
// const bodyParser = require("body-parser");
// const cors = require("cors");

// const app = express();
// const port = 5000;

// // Middleware
// app.use(cors());
// app.use(bodyParser.json());

// // 🔹 Webhook API xử lý Intent "hoi_gia"
// app.post("/webhook", (req, res) => {
//   const intent = req.body.queryResult.intent.displayName; // Intent hiện tại
//   let responseText = "Xin lỗi, tôi không hiểu yêu cầu của bạn.";

//   if (intent === "hoi_gia") {
//     // 🔹 Lấy thông tin sản phẩm từ request
//     const product = req.body.queryResult.parameters.product || "sản phẩm";

//     // 🔹 Dữ liệu giá sản phẩm (giả lập)
//     const productPrices = {
//       "ghế sofa": "5.000.000 VNĐ",
//       "bàn làm việc": "3.500.000 VNĐ",
//       "kệ trang trí": "2.000.000 VNĐ"
//     };

//     // 🔹 Kiểm tra sản phẩm có trong danh sách không
//     if (productPrices[product.toLowerCase()]) {
//       responseText = `Giá của ${product} là ${productPrices[product.toLowerCase()]}.`;
//     } else {
//       responseText = `Xin lỗi, tôi không tìm thấy giá của ${product}.`;
//     }
//   }

//   // 🔹 Trả phản hồi về Dialogflow
//   res.json({
//     fulfillmentText: responseText,
//   });
// });

// // Chạy server
// app.listen(port, () => {
//   console.log(`✅ Webhook đang chạy tại http://localhost:${port}`);
// });

const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");

const app = express();
const port = 5000;

// Middleware
app.use(cors());
app.use(bodyParser.json());

// 🔹 Webhook API xử lý Intent "hoi_gia"
app.post("/webhook", (req, res) => {
  const intent = req.body.queryResult.intent.displayName; // Intent hiện tại
  let responseText = "Xin lỗi, tôi không hiểu yêu cầu của bạn.";

  if (intent === "hoi_gia") {
    // 🔹 Lấy thông tin sản phẩm từ request (kiểm tra null/undefined)
    const product = req.body.queryResult.parameters.product 
      ? req.body.queryResult.parameters.product.toLowerCase()
      : "";

    // 🔹 Dữ liệu giá sản phẩm (giả lập)
    const productPrices = {
      "ghế sofa": "5.000.000 VNĐ",
      "bàn làm việc": "3.500.000 VNĐ",
      "kệ trang trí": "2.000.000 VNĐ"
    };

    // 🔹 Kiểm tra sản phẩm có trong danh sách không
    if (product && productPrices[product]) {
      responseText = `Giá của ${product} là ${productPrices[product]}.`;
    } else if (product) {
      responseText = `Xin lỗi, tôi không tìm thấy giá của "${product}". Bạn có thể thử với sản phẩm khác không?`;
    } else {
      responseText = `Bạn vui lòng cho tôi biết tên sản phẩm bạn muốn hỏi giá không?`;
    }
  }

  // 🔹 Trả phản hồi về Dialogflow
  res.json({
    fulfillmentText: responseText,
  });
});

// Chạy server
app.listen(port, () => {
  console.log(`✅ Webhook đang chạy tại http://localhost:${port}`);
});
