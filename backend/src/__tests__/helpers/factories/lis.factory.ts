import { Express } from "express";
import request from "supertest";

import { Gender } from "../../../enums/gender.enum";
import { TestRequestPriority } from "../../../enums/test-request.enum";

export const createTestRequestFixture = async (
    app: Express,
    token: string,
    testListId: string,
    patientName: string
) => {
    await request(app)
        .post("/api/test-requests")
        .set("Authorization", `Bearer ${token}`)
        .send({
            test_request: {
                doctor_infor: {
                    doctor_name: "Dr Test",
                    department: "Laboratory",
                    diagnostic: "Test fixture",
                },
                patient_infor: {
                    patient_name: patientName,
                    dob: "1990-01-01",
                    gender: Gender.OTHER,
                },
                priority: TestRequestPriority.LEVEL_1,
            },
            test_lists: [testListId],
        })
        .expect(201);

    const response = await request(app)
        .get("/api/test-requests")
        .query({ search: patientName })
        .set("Authorization", `Bearer ${token}`)
        .expect(200);

    expect(response.body.total).toBe(1);
    return response.body.data[0];
};
