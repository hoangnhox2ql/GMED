import { Types } from "mongoose";

export interface ITestCatalogue {
  test_catalogue_code: string;
  test_catalogue_name: string;
  description?: string;
  status: boolean;
  created_by?: Types.ObjectId;
  created_at: Date;
  updated_by?: Types.ObjectId;
  updated_at: Date;
  test_lists: Types.ObjectId[];
}
