const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const { Troubleshoot } = require("@mui/icons-material");
const dotenv = require("dotenv").config();
const Stripe = require('stripe');
const { Decimal128 } = require("mongodb");
const { GoogleAuth } = require("google-auth-library");
const nodemailer = require("nodemailer");

const app = express()
app.use(cors())
app.use(express.json({limit: "10mb"}))
app.use(express.urlencoded({ extended: true }));





const PORT = process.env.PORT || 5000;


mongoose
  .connect(process.env.MONGODB_URL, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log("✅ Kết nối MongoDB thành công!"))
  .catch((err) => console.error("❌ Lỗi kết nối MongoDB:", err));

// ✅ API lấy Access Token từ Google (cho Dialogflow)
app.get("/get-token", async (req, res) => {
  try {
    const auth = new GoogleAuth({
      keyFile: "dialogflow-key.json",
      scopes: "https://www.googleapis.com/auth/cloud-platform",
    });

    const client = await auth.getClient();
    const accessToken = await client.getAccessToken();

    res.json({ token: accessToken.token });
  } catch (error) {
    console.error("❌ Lỗi khi lấy Access Token:", error);
    res.status(500).json({ error: "Không thể lấy Access Token" });
  }
});


// ✅ API Webhook cho Dialogflow

app.post("/webhook", express.json(), async (req, res) => {
  const intent = req.body.queryResult.intent.displayName;
  let responseText = "Xin lỗi, tôi chưa hiểu ý bạn.";

  if (intent === "Hỗ trợ mua hàng") {
    responseText = "Chúng tôi có rất nhiều sản phẩm cho bạn! Bạn cần hỗ trợ gì?";
  } else if (intent === "Kiểm tra đơn hàng") {
    responseText = "Vui lòng cung cấp mã đơn hàng để chúng tôi kiểm tra cho bạn.";
  }

  res.json({
    fulfillmentText: responseText,
  });
});



const userSchema = mongoose.Schema({
  firstName : String,
  lastName : String,
  email : {
    type : String,
    unique : true,
  },
  password : String,
  confirmPassword : String,

  // NEW FIELDS
  twoFactorEnabled: {
    type: Boolean,
    default: false,
  },
  recoveryEmail: {
    type: String,
    default: "",
  },
});

const userModel = mongoose.model("user", userSchema);

// Route GET để kiểm tra webhook từ trình duyệt
app.get("/webhook", (req, res) => {
  res.send("✅ Webhook đang hoạt động! Nhưng hãy sử dụng POST request để gửi dữ liệu.");
});

// Route POST để nhận request từ Dialogflow
app.post("/webhook", express.json(), async (req, res) => {
  try {
    const intent = req.body.queryResult.intent.displayName;
    let responseText = "Xin lỗi, tôi chưa hiểu ý bạn.";

    if (intent === "Hỗ trợ mua hàng") {
      responseText = "Chúng tôi có rất nhiều sản phẩm cho bạn! Bạn cần hỗ trợ gì?";
    } else if (intent === "Kiểm tra đơn hàng") {
      responseText = "Vui lòng cung cấp mã đơn hàng để chúng tôi kiểm tra cho bạn.";
    } else if (intent === "Hỏi giá sản phẩm") {
      // Kiểm tra xem có nhận được tham số Product không
      const productName = req.body.queryResult.parameters.Product || "";
      
      if (!productName) {
        responseText = "Vui lòng cung cấp tên sản phẩm bạn muốn tra giá.";
      } else {
        // Tìm sản phẩm trong MongoDB
        try {
          const product = await productModel.findOne({ name: { $regex: productName, $options: "i" } });
          if (product) {
            const link = `https://nongnghieptute.com/details/${product._id}`;
            responseText = `Giá của sản phẩm "${product.name}" là ${product.price} VNĐ.\nXem chi tiết: ${link}`;
          } else {
            responseText = `Xin lỗi, không tìm thấy sản phẩm "${productName}" trong kho.`;
          }
        } catch (error) {
          console.error("❌ Lỗi truy vấn DB:", error);
          responseText = "Đã có lỗi xảy ra khi truy xuất thông tin sản phẩm.";
        }
      }
    }

    // Trả kết quả về Dialogflow
    res.json({ fulfillmentText: responseText });

  } catch (error) {
    console.error("❌ Lỗi xử lý webhook:", error);
    res.status(500).json({ error: "Lỗi webhook" });
  }
});

// Api
app.get("/",(req,res) => {
    res.send("server is running")
})

// signup
app.post("/signup", (req,res) => {
    console.log(req.body)

    const {email} = req.body
    userModel.findOne({ email: email })
    .then((result) => {
      if (result) {
        res.send({message: "Email id đã được đăng ký", alert : false})
      }
       else {
        const data = userModel(req.body)
        const save = data.save()
        res.send({message: "Đăng ký thành công !", alert : true})
      }
    })
    .catch((err) => {
      console.error(err)
      res.status(500).send(err)
    })
})
//end signup
app.post("/update-security", async (req, res) => {
  try {
    const { email, twoFactorEnabled, recoveryEmail } = req.body;

    // Tìm user theo email
    const user = await userModel.findOne({ email: email });
    if (!user) {
      return res.send({ message: "Không tìm thấy tài khoản!", alert: false });
    }

    // Cập nhật thông tin bảo mật
    user.twoFactorEnabled = twoFactorEnabled;
    user.recoveryEmail = recoveryEmail;
    await user.save(); // Lưu vào DB

    // Trả về thông tin user đã cập nhật
    const dataSend = {
      _id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      twoFactorEnabled: user.twoFactorEnabled,
      recoveryEmail: user.recoveryEmail,
    };
    res.send({ message: "Cập nhật bảo mật thành công!", alert: true, data: dataSend });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: "Đã có lỗi xảy ra!", alert: false });
  }
});
// login
app.post("/login", (req, res) => {
  console.log(req.body);
  const { email, password } = req.body; // Lấy email và password từ request
  userModel.findOne({ email: email })
    .then((result) => {
      if (result) {
        // Kiểm tra password (so sánh trực tiếp, lưu ý: nên sử dụng hash mật khẩu trong thực tế)
        if (result.password === password) {
          const dataSend = {
            _id: result._id,
            firstName: result.firstName,
            lastName: result.lastName,
            email: result.email,
          };
          console.log(dataSend);
          res.send({ message: "Đăng nhập thành công !", alert: true, data: dataSend });
        } else {
          res.send({ message: "Mật khẩu không đúng!", alert: false });
        }
      } else {
        res.send({ message: "Email không tồn tại, vui lòng đăng ký!", alert: false });
      }
    })
    .catch((err) => {
      res.status(500).send(err);
    });
});
// end login
// change-password endpoint
app.post("/change-password", async (req, res) => {
  const { email, newPassword } = req.body;
  if (!email || !newPassword) {
    return res.send({ message: "Email và mật khẩu mới không được để trống", alert: false });
  }
  try {
    // Cập nhật password và confirmPassword bằng newPassword
    const result = await userModel.findOneAndUpdate(
      { email: email },
      { password: newPassword, confirmPassword: newPassword }
    );
    if (result) {
      res.send({ message: "Mật khẩu đã được thay đổi thành công!", alert: true });
    } else {
      res.send({ message: "Không tìm thấy tài khoản!", alert: false });
    }
  } catch (err) {
    res.status(500).send({ message: "Đã có lỗi xảy ra!", alert: false });
  }
});


const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER, // Gmail của bạn
    pass: process.env.EMAIL_PASS, // App Password
  },
});

// In-memory store OTP
const otpStore = {};

/* ----------------------
   API gửi OTP 
   ---------------------- */
app.post("/send-otp", async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).send({ message: "Email bắt buộc", alert: false });
  }

  // Tạo mã OTP 6 chữ số
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  // Lưu OTP vào otpStore, hợp lệ trong 5 phút
  otpStore[email] = { otp, expires: Date.now() + 5 * 60 * 1000 };

  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: email,
    subject: "Mã OTP của bạn",
    text: `Mã OTP của bạn là: ${otp}. Nó có hiệu lực trong 5 phút.`,
  };

  try {
    await transporter.sendMail(mailOptions);
    res.send({ message: "OTP đã được gửi đến email của bạn", alert: true });
  } catch (err) {
    console.error("Lỗi gửi OTP:", err);
    res.status(500).send({ message: "Gửi OTP thất bại", alert: false });
  }
});

/* ----------------------
   API xác thực OTP
   ---------------------- */
app.post("/verify-otp", (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) {
    return res.status(400).send({ message: "Email và OTP bắt buộc", alert: false });
  }

  const record = otpStore[email];
  if (!record) {
    return res.send({ message: "OTP không tồn tại hoặc đã hết hạn", alert: false });
  }

  // Kiểm tra thời hạn
  if (Date.now() > record.expires) {
    delete otpStore[email];
    return res.send({ message: "OTP đã hết hạn", alert: false });
  }

  // So sánh OTP
  if (record.otp === otp) {
    delete otpStore[email];
    return res.send({ message: "OTP xác thực thành công", alert: true });
  } else {
    return res.send({ message: "OTP không đúng", alert: false });
  }
});
app.post("/update-security", async (req, res) => {
  try {
    const { email, twoFactorEnabled, recoveryEmail } = req.body;
    const user = await userModel.findOne({ email });
    if (!user) {
      return res.send({ message: "Không tìm thấy tài khoản!", alert: false });
    }
    user.twoFactorEnabled = twoFactorEnabled;
    user.recoveryEmail = recoveryEmail;
    await user.save();
    const dataSend = {
      _id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      twoFactorEnabled: user.twoFactorEnabled,
      recoveryEmail: user.recoveryEmail,
    };
    res.send({ message: "Cập nhật bảo mật thành công!", alert: true, data: dataSend });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: "Đã có lỗi xảy ra!", alert: false });
  }
});

// Các endpoint product và Stripe giữ nguyên
// ... (Code product, create-checkout-session, v.v.)

app.post("/check-email-exist", async (req, res) => {
  const { email } = req.body;
  if (!email) return res.send({ message: "Thiếu email", exists: false });

  const user = await userModel.findOne({ email });
  if (user) {
    res.send({ message: "Email hợp lệ", exists: true });
  } else {
    res.send({ message: "Email chưa được đăng ký", exists: false });
  }
});

// product section
const ProductSchema = mongoose.Schema({
    name : String,
    price : Number , // Use Decimal128 for price
    categories : {
      category : String,
      materials : String,
      style : String,
      areas : String,
    },
    color1: String,
    color2: String,
    color3: String,
    rating : Number,
    image : String,
    image2 : String,
    image3 : String,
    image4 : String,
    image5 : String,
    image6 : String,
    description : String,

    stock: { type: Number, default: 0 },
    sold: { type: Number, default: 0 },
});
const productModel = mongoose.model("Product",ProductSchema)

// save product in database
app.post("/uploadProduct", async(req,res) => {
  console.log(req.body)
  const  data = await productModel(req.body)
  const datasave = await data.save()
  res.send({message : " Tải sản phẩm lên thành công !"})

})
//
app.get("/product", async(req,res) => {
  const data = await productModel.find({})
  res.send(JSON.stringify(data))

})
app.put("/product/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const product = await productModel.findById(id);
    if (product) {
      res.json(product);
    } else {
      res.status(404).json({ message: "Không tìm thấy sản phẩm" });
    }
    const updatedProduct = await productModel.findByIdAndUpdate(id, req.body, { new: true });
    if (!updatedProduct) {
      return res.status(404).json({ message: "Không tìm thấy sản phẩm!" });
    }
    res.json({ message: "Cập nhật sản phẩm thành công!", product: updatedProduct });
  } catch (error) {
    console.error("Lỗi cập nhật sản phẩm:", error);
    res.status(500).json({ message: "Đã có lỗi xảy ra khi cập nhật sản phẩm." });
  }
});
// end product
// Thêm dưới chỗ bạn định nghĩa userModel
// userModel = mongoose.model("user", userSchema);

app.get("/all-accounts", async (req, res) => {
  try {
    // Lấy toàn bộ user từ MongoDB
    const allUsers = await userModel.find({});
    // Trả về dạng JSON
    res.json(allUsers);
  } catch (err) {
    console.error("Lỗi lấy danh sách tài khoản:", err);
    res.status(500).json({ message: "Lỗi lấy danh sách tài khoản" });
  }
});
app.delete("/delete-account", async (req, res) => {
  try {
    // Lấy id từ body
    const { id } = req.body;

    // Tìm và xóa user theo _id
    const deletedUser = await userModel.findByIdAndDelete(id);

    if (deletedUser) {
      res.json({ message: "Xóa tài khoản thành công!", alert: true });
    } else {
      res.json({ message: "Không tìm thấy tài khoản!", alert: false });
    }
  } catch (err) {
    console.error("Lỗi xóa tài khoản:", err);
    res.status(500).json({ message: "Lỗi xóa tài khoản", alert: false });
  }
});

//product Search
app.get("/products", async (req, res) => {
  const { name_like } = req.query;
  const query = name_like ? { name: { $regex: name_like, $options: 'i' } } : {};

  try {
    const data = await productModel.find(query);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// product Search
console.log(process.env.STRIPE_SECRET_KEY)


const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);


app.post("/create-checkout-session", async (req, res) => {
  try {
      console.log("Received Checkout Request:", req.body);

      const params = {
          submit_type: "pay",
          mode: "payment",
          payment_method_types: ["card"],
          billing_address_collection: "auto",
          shipping_options: [{ shipping_rate: "shr_1QvEKyQCzVGcrKdSRzaf7hFm" }],

          line_items: req.body.map((item) => {
              console.log(`Item: ${item.name}, Price: ${item.price}, Quantity: ${item.qty}`);

              return {
                  price_data: {
                      currency: "VND",  // Đảm bảo đơn vị tiền tệ đúng
                      product_data: { name: item.name },
                      unit_amount: Math.round(item.price * 1000),
                  },
                  adjustable_quantity: { enabled: true, minimum: 1 },
                  quantity: item.qty
              };
          }),

          success_url: `${process.env.FRONTEND_URL}/success`,
          cancel_url: `${process.env.FRONTEND_URL}/cancel`,
      };

      const session = await stripe.checkout.sessions.create(params);
      res.status(200).json(session.id);
  } catch (err) {
      console.error("Stripe Error:", err);
      res.status(err.statusCode || 500).json(err.message);
  }
});
// PUT /api/users/toggle-role/:id
// Chuyển giữa 'admin' và 'user'
app.put("/toggle-role/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    user.role = user.role === "admin" ? "user" : "admin";
    await user.save();
    res.status(200).json({ success: true, message: "Đã cập nhật vai trò!" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Lỗi server", error });
  }
});

// Định nghĩa schema cho notification
const notificationSchema = mongoose.Schema({
  email: { type: String, required: true },
  message: { type: String, required: true },
  link: { type: String, default: "" },
  time: { type: String, required: true },
  read: { type: Boolean, default: false }
});

const notificationModel = mongoose.model("Notification", notificationSchema);

// POST /notifications: Tạo thông báo mới
app.post("/notifications", async (req, res) => {
  try {
    const notification = new notificationModel(req.body);
    const savedNotification = await notification.save();
    res.json(savedNotification);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /notifications?email=...: Lấy danh sách thông báo theo email
app.get("/notifications", async (req, res) => {
  try {
    const { email } = req.query;
    const notifications = await notificationModel.find({ email });
    res.json(notifications);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PATCH /notifications/:id: Cập nhật thông báo (ví dụ: đánh dấu đã đọc)
app.patch("/notifications/:id", async (req, res) => {
  try {
    const updatedNotification = await notificationModel.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );
    res.json(updatedNotification);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
app.listen(PORT, () => console.log("Server is running at port: " + PORT));
