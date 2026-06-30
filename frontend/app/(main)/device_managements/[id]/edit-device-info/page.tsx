"use client";
import React from "react";
import { BreadCrumb } from "primereact/breadcrumb";
import GenericButton from "@/layout/components/GenericButton";
import { useParams, useRouter } from "next/navigation";
import { DeviceType } from "@/modules/device-management/enums/device.enum";
import DeviceDetailForm from "@/modules/device-management/components/device/DeviceDetailForm";

// Import từ device-management module
import { useDeviceForm } from "@/modules/device-management/hooks/useDeviceForm";
import {
	DeviceInfoForm,
	ConnectionConfigForm,
	DeviceActivationForm,
} from "@/modules/device-management/components";
import {
	EDIT_DEVICE_BREADCRUMB_ITEMS,
	BREADCRUMB_HOME,
	PAGE_TITLES,
	BUTTON_LABELS,
} from "@/modules/device-management/constants/device.constant";

const EditDeviceInfoPage = () => {
	const params = useParams();
	const deviceId = (params?.id as string) || "";
	const router = useRouter();

	// Sử dụng custom hook
	const {
		deviceData,
		loading,
		workstations,
		selectedWorkstation,
		setSelectedWorkstation,
		sampleTypes,
		selectedSampleType,
		setSelectedSampleType,
		connectionType,
		setConnectionType,
		validationErrors,
		submitted,
		handleInputChange,
		handleTechnicalLinkChange,
		handleUpdateDevice,
	} = useDeviceForm(deviceId);

	// Setup breadcrumb với navigation
	const breadcrumbHome = {
		...BREADCRUMB_HOME,
		command: () => router.push("/"),
	};

	const breadcrumbItems = EDIT_DEVICE_BREADCRUMB_ITEMS.map((item, index) => {
		if (index === 0) {
			return {
				...item,
				command: () => router.push("/device_managements"),
			};
		} else if (index === 1) {
			return {
				...item,
				command: () => router.push("/device_managements/list-device"),
			};
		}
		return item;
	});

	return (
		<div className="layout-main" style={{ marginBottom: "8px" }}>
			<BreadCrumb home={breadcrumbHome} model={breadcrumbItems} className="mb-3" />
			<div className="card" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
				<div className="flex align-items-center gap-3">
					<i className="pi pi-sitemap" style={{ fontSize: "2rem" }}></i>
					<h2>{PAGE_TITLES.PAGE_EDIT_DEVICE}</h2>
				</div>
				{loading ? (
					<div>Đang tải dữ liệu...</div>
				) : (
					<div style={{ display: "flex", gap: "20px" }}>
						{/* Device Info Form */}
						<DeviceInfoForm
							deviceData={deviceData}
							onInputChange={handleInputChange}
							workstations={workstations}
							selectedWorkstation={selectedWorkstation}
							setSelectedWorkstation={setSelectedWorkstation}
							sampleTypes={sampleTypes}
							selectedSampleType={selectedSampleType}
							setSelectedSampleType={setSelectedSampleType}
							connectionType={connectionType}
							setConnectionType={setConnectionType}
							validationErrors={validationErrors}
							submitted={submitted}
							loading={loading}
						/>

						{/* Connection Config Form */}
						<div className="flex-1">
							<ConnectionConfigForm
								connectionType={connectionType}
								deviceData={deviceData}
								onTechnicalLinkChange={handleTechnicalLinkChange}
								validationErrors={validationErrors}
								submitted={submitted}
							/>

							{/* Device Activation */}
							<DeviceActivationForm
								deviceData={deviceData}
								onInputChange={handleInputChange}
							/>
						</div>
					</div>
				)}

				{/* Device Detail Form - giữ nguyên như cũ */}
				<DeviceDetailForm
					protocol={connectionType}
					testDeviceData={{
						_id: deviceData?._id,
						device_name: deviceData?.device_name || "",
						device_code: deviceData?.device_code || "",
						device_protocol: connectionType,
						device_type: deviceData?.device_type || DeviceType.LABO,
						supplier: deviceData?.supplier || "",
						sample_type: selectedSampleType,
						workstation: selectedWorkstation,
						status: deviceData?.status || 0,
					}}
					connectionData={
						connectionType === "tcp_client"
							? {
									ip: deviceData?.technical_link?.tcp_client?.ip_address || "",
									port: Number(deviceData?.technical_link?.tcp_client?.port) || 0,
								}
							: connectionType === "tcp_server"
							? {
									ip: deviceData?.technical_link?.tcp_server?.ip_address || "",
									port: Number(deviceData?.technical_link?.tcp_server?.port) || 0,
								}
							: connectionType === "serial"
							? {
									port: deviceData?.technical_link?.serial?.port || "",
									baud_rate: Number(deviceData?.technical_link?.serial?.baud_rate) || 0,
									parity: Number(deviceData?.technical_link?.serial?.parity) || 0,
									data_bits: Number(deviceData?.technical_link?.serial?.data_bits) || 0,
									stop_bits: Number(deviceData?.technical_link?.serial?.stop_bits) || 0,
								}
							: null
					}
				/>

				{/* Action Buttons */}
				<div className="flex justify-between mt-4 px-36">
					<GenericButton
						label={BUTTON_LABELS.BACK}
						severity="danger"
						className="p-button p-component border text-black px-4 py-2 rounded-lg mr-auto"
						outlined
						onClick={() => window.history.back()}
					/>
					<GenericButton
						className="p-button p-component border text-black px-4 py-2 rounded-lg ml-auto"
						label={BUTTON_LABELS.UPDATE}
						outlined
						disabled={loading}
						onClick={() => handleUpdateDevice()}
					/>
				</div>
			</div>
		</div>
	);
};

export default EditDeviceInfoPage;
