import { Schema, model } from "mongoose";
import { IDetailUser, IUser } from "../interfaces/user.interface";
import { Gender } from "../../../enums/gender.enum";

const detailSchema = new Schema<IDetailUser>(
  {
    user_code: { 
      type: String, 
      required: [true, "Mã nhân sự là bắt buộc!"],
      unique: true 
    },
    name: { type: String, required: [true, "Tên là bắt buộc!"] },
    avatar: { type: String },
    dob: { type: Date },
    address: { type: String },
    gender: {
      type: Number,
      enum: Object.values(Gender),
      required: [true, "Giới tính là bắt buộc!"],
    },
  },
  { _id: false }
);

const userSchema = new Schema<IUser>(
  {
    username: {
      type: String,
      required: [true, "Tên tài khoản là bắt buộc!"],
      unique: true,
    },
    password: {
      type: String,
      required: [true, "Mật khẩu là bắt buộc!"],
      select: false,
    },
    roles: [{ type: Schema.Types.ObjectId, ref: "Role" }],
    created_by: { type: Schema.Types.ObjectId, ref: "User" },
    updated_by: { type: Schema.Types.ObjectId, ref: "User" },
    status: { type: Boolean, default: true },
    // Stores a SHA-256 hash of the active refresh token, never the raw token.
    refresh_token: { type: String, default: null, select: false },
    token_version: { type: Number, default: 0 },
    password_reset_required: { type: Boolean, default: false },
    detail_user: { type: detailSchema, required: true },
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  }
);

userSchema.index({ status: 1 });
userSchema.index({ roles: 1 });
userSchema.index({ "detail_user.name": 1 });
userSchema.index(
  {
    username: "text",
    "detail_user.user_code": "text",
    "detail_user.name": "text",
  },
  { name: "user_text_search_idx" }
);

export const UserModel = model<IUser>("User", userSchema);
