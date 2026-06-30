import request from "supertest";

import { DeviceStatus } from "../../../modules/device-management/enums/device.enum";
import { DeviceModel } from "../../../modules/device-management/models/device.model";
import { createApp } from "../../helpers/app";
import { createSuperAdmin, login } from "../../helpers/auth";
import { cleanupByRunId } from "../../helpers/cleanup";
import { connectTestDb, disconnectTestDb } from "../../helpers/db";
import { createDeviceFixture } from "../../helpers/factories/device.factory";

const runId = `device_connection_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const originalFetch = global.fetch;

beforeAll(connectTestDb);
beforeEach(async () => {
    await cleanupByRunId(runId);
    global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: true }),
    }) as any;
});
afterEach(async () => {
    global.fetch = originalFetch;
    await cleanupByRunId(runId);
});
afterAll(async () => {
    await cleanupByRunId(runId);
    await disconnectTestDb();
});

describe("Device connection integration", () => {
    it("transitions device connection status without a real workstation", async () => {
        const app = createApp();
        const { user } = await createSuperAdmin(runId, "device_connection_admin");
        const token = await login(app, user.username);

        const active = await createDeviceFixture(runId, user._id, DeviceStatus.ACTIVE);
        await request(app)
            .post(`/api/devices/${active.device._id}/disconnect`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect((global.fetch as jest.Mock).mock.calls.length).toBeGreaterThan(0);
        expect((await DeviceModel.findById(active.device._id).lean())?.status).toBe(
            DeviceStatus.INACTIVE
        );

        await request(app)
            .post(`/api/devices/${active.device._id}/activate`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect((await DeviceModel.findById(active.device._id).lean())?.status).toBe(
            DeviceStatus.ACTIVE
        );

        await request(app)
            .post(`/api/devices/${active.device._id}/test-connection`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect((await DeviceModel.findById(active.device._id).lean())?.status).toBe(
            DeviceStatus.CHECKING
        );

        const notChecked = await createDeviceFixture(
            runId,
            user._id,
            DeviceStatus.NOT_CHECKED
        );
        await request(app)
            .post(`/api/devices/${notChecked.device._id}/connect`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(
            (await DeviceModel.findById(notChecked.device._id).lean())?.status
        ).toBe(DeviceStatus.ACTIVE);
    });

    it("creates a test-connection device and rejects inactive devices", async () => {
        const app = createApp();
        const { user } = await createSuperAdmin(runId, "device_test_admin");
        const token = await login(app, user.username);
        const { sampleType, workstation } = await createDeviceFixture(
            runId,
            user._id,
            DeviceStatus.INACTIVE
        );

        await request(app)
            .post("/api/devices/test-connection")
            .set("Authorization", `Bearer ${token}`)
            .send({
                device_code: `${runId}_TEST_CONNECTION_DEVICE`,
                device_protocol: "tcp_server",
                device_name: `${runId} test connection device`,
                status: DeviceStatus.ACTIVE,
                sample_type: sampleType._id.toString(),
                workstation: workstation._id.toString(),
                technical_link: {
                    tcp_server: {
                        ip_address: "127.0.0.1",
                        port: 7777,
                    },
                },
            })
            .expect(201);

        const checkingDevice = await DeviceModel.findOne({
            device_code: `${runId}_TEST_CONNECTION_DEVICE`,
        }).lean();
        expect(checkingDevice?.status).toBe(DeviceStatus.CHECKING);
        expect(checkingDevice?.old_status).toBe(DeviceStatus.ACTIVE);

        const inactiveDevice = await DeviceModel.findOne({
            status: DeviceStatus.INACTIVE,
            device_code: new RegExp(`^${runId}_DEVICE_`),
        }).lean();

        await request(app)
            .post(`/api/devices/${inactiveDevice?._id}/test-connection`)
            .set("Authorization", `Bearer ${token}`)
            .expect(400)
            .expect((res) => {
                expect(res.body.message).toContain(
                    "Thiết bị đang ở trạng thái không hoạt động"
                );
            });
    });
});
