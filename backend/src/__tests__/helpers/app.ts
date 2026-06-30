import express, { Express } from "express";

import { bootstrapExpress } from "../../app";

export const createApp = (): Express => {
    const app = express();
    bootstrapExpress(app);
    return app;
};
