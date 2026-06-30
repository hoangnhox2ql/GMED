#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import pandas as pd
import json
import numpy as np

def clean_value(value):
    """Clean and convert value to appropriate type"""
    if pd.isna(value) or value == '':
        return None
    if isinstance(value, str):
        value = value.strip()
        if value == '':
            return None
    try:
        # Try to convert to float first
        float_val = float(value)
        # If it's a whole number, return as int, otherwise as float
        if float_val == int(float_val):
            return int(float_val)
        return float_val
    except (ValueError, TypeError):
        return str(value)

def build_range_string(cran_1, cran_2, cran_3, cran_4):
    """Build range string from 4 range values"""
    values = [cran_1, cran_2, cran_3, cran_4]
    cleaned_values = []
    
    for val in values:
        cleaned = clean_value(val)
        if cleaned is not None:  # Keep zero values, only exclude None/empty
            cleaned_values.append(str(cleaned))
    
    if len(cleaned_values) == 0:
        return ""
    elif len(cleaned_values) == 1:
        return cleaned_values[0]
    else:
        return "-".join(cleaned_values)

def map_test_name_to_code(test_name):
    """Map Vietnamese test names to test index codes based on our actual test_indices.csv"""
    mapping = {
        # Urine tests
        'Tỷ trọng': 'SPECIFIC_GRAVITY',
        'pH': 'PH_URINE', 
        'Glucose': 'GLUCOSE_URINE',
        'Protein': 'PROTEIN_URINE',
        'Nitrite': 'NITRITE_URINE',
        'Ketone': 'KETONE_URINE',
        'Bilirubin': 'BILIRUBIN_URINE',
        'Urobilinogen': 'UROBILINOGEN_URINE',
        'Hồng cầu': 'RBC_URINE',
        'Bạch cầu': 'LEUKOCYTE_URINE',
        'Các tinh thể': 'CRYSTALS_URINE',
        'Các hình trụ': 'CASTS_URINE',
        
        # Blood tests
        'Huyết sắc tố': 'HGB',
        'Hématocrit (HCT)': 'HCT',
        'Tiểu cầu': 'PLT',
        'Tỷ lệ BC trung tính (NEUT)': 'NEUT',
        'Tỷ lệ BC ái toan (EOSIN)': 'EOS',
        'Tỷ lệ BC lympho (LYMPH)': 'LYMPH',
        'Tỷ lệ BC mono (MONO)': 'MONO',
        'Tỷ lệ BC ái kiềm (BASO)': 'BASO',
        'RDW_CV': 'RDW_CV',
        'RDW_SD': 'RDW_SD',
        'MCH': 'MCH',
        'MCV': 'MCV',
        'MCHC': 'MCHC',
        'MPV': 'MPV',
        'PDW': 'PDW',
        'Số lượng BC trung tính': 'NEUT_COUNT',
        'Số lượng BC ái kiềm': 'BASO_COUNT',
        'Số lượng BC ái toan': 'EOS_COUNT',
        'Số lượng BC mono': 'MONO_COUNT',        'Số lượng BC Lympho': 'LYMPH_COUNT',
        'TỶ LỆ NRBC': 'NRBC_PERCENT',
        'TỶ LỆ IG': 'IG_PERCENT', 
        'SỐ LƯỢNG NRBC': 'NRBC_COUNT',
        'SỐ LƯỢNG IG': 'IG_COUNT',
        'Tỷ lệ NRBC': 'NRBC_PERCENT',
        'Tỷ lệ IG': 'IG_PERCENT', 
        'Số lượng NRBC': 'NRBC_COUNT',
        'Số lượng IG': 'IG_COUNT',
        'P-LCR': 'P_LCR',
        'PCT': 'PCT',
          # Chemistry tests
        'Hemoglobin A1c (HbA1c)': 'HBA1C',
        'Hemoglobin A1c (glycated hemoglobin)': 'HBA1C_GLYCATED',
        'K+': 'K',
        'Na+': 'NA',  
        'Cl-': 'CL',
        'Ca++': 'CA',
        'KALIUM': 'KALIUM',
        'Kalium': 'KALIUM',
        'NATRIUM': 'NATRIUM',
        'Natrium': 'NATRIUM',        'CHLOR': 'CHLOR',
        'Chlor': 'CHLOR',
        'CALCIUM': 'CA',
        'Calcium': 'CA',
        'CALCIUM ION HÓA': 'ICA',
        'Calcium ion hóa': 'ICA',
          # Coagulation tests
        'FIBRINOGEN': 'FIBRINOGEN_ALT',
        'Fibrinogen': 'FIBRINOGEN_ALT',
        'TỈ LỆ PROTHROMBIN': 'PT_RATIO_ALT',
        'Tỉ lệ prothrombin': 'PT_RATIO_ALT',
        'INR': 'INR',
        'THỜI GIAN PROTHROMBIN(TQ)': 'PT_TIME_ALT',
        'Thời gian prothrombin(TQ)': 'PT_TIME_ALT',
        'THỜI GIAN CEPHALIN - KAOLIN': 'CK_TIME',
        'Thời gian Cephalin - Kaolin': 'CK_TIME',
        
        # Blood gas tests  
        'PCO2': 'PCO2',
        'pCO2': 'PCO2',
        'PO2': 'PO2',
        'pO2': 'PO2',
        'BEECF': 'BE',
        'BEecf': 'BE',
        'HCO3': 'HCO3',
        'TCO2': 'TCO2',
        'SO2': 'SO2',
        'sO2': 'SO2',
        'NA': 'NATRIUM',
        'Na': 'NATRIUM',
        'K': 'KALIUM', 
        'ICA': 'ICA',
        'iCa': 'ICA',
        'CL': 'CHLOR',
        'Cl': 'CHLOR'
    }
    
    return mapping.get(test_name, test_name)

def get_sample_type_code(test_list_name):
    """Determine sample type code based on test list name"""
    if 'nước tiểu' in test_list_name.lower() or 'urine' in test_list_name.lower():
        return 'URINE'
    elif 'máu' in test_list_name.lower() or 'huyết' in test_list_name.lower():
        return 'BLOOD'
    else:
        return 'SERUM'  # Default

def main():
    # Read the source CSV file
    print("Reading source data...")
    df = pd.read_csv('Danh mục loại khám - Danh mục xét nghiệm - Sheet1.csv')
    
    # Group by test list name (STT column)
    test_lists = {}
    
    for _, row in df.iterrows():
        stt = clean_value(row['STT'])
        if stt is None:
            continue
            
        test_list_name = clean_value(row['Tên xét nghiệm'])
        test_param_name = clean_value(row['Tên thông số xét nghiệm'])
        usage = clean_value(row['Sử dụng'])
        
        # Skip if not used
        if usage != 'Có':
            continue
            
        if test_list_name is None or test_param_name is None:
            continue
            
        # Initialize test list if not exists
        if stt not in test_lists:
            test_lists[stt] = {
                'test_list_name': test_list_name,
                'description': f'Xét nghiệm {test_list_name.lower()}',
                'sample_type_code': get_sample_type_code(test_list_name),
                'test_indices': []
            }
        
        # Build male and female ranges
        male_range = build_range_string(
            row['Cận nam 1'], row['Cận nam 2'], 
            row['Cận nam 3'], row['Cận nam 4']
        )
        
        female_range = build_range_string(
            row['Cận nữ 1'], row['Cận nữ 2'], 
            row['Cận nữ 3'], row['Cận nữ 4']
        )
        
        # Get unit
        unit = clean_value(row['Đơn vị tính'])
        if unit is None:
            unit = ""
        
        # Get order
        order = clean_value(row['STT Hiển thị'])
        if order is None:
            order = len(test_lists[stt]['test_indices']) + 1
        
        # Get normal values
        normal_values_1 = clean_value(row['Giá trị bình thường 1'])
        normal_values_2 = clean_value(row['Giá trị bình thường 2'])
        normal_values = normal_values_1 if normal_values_1 else normal_values_2
        if normal_values is None:
            normal_values = ""
        
        # Build ranges object
        ranges = {
            'male': male_range if male_range else "",
            'female': female_range if female_range else "",
            'normal_values': str(normal_values)
        }
        
        # Add Red, Blue, Yellow if available
        red = clean_value(row['Red'])
        blue = clean_value(row['Blue'])
        yellow = clean_value(row['Yellow'])
        
        if red:
            ranges['red'] = str(red)
        if blue:
            ranges['blue'] = str(blue)
        if yellow:
            ranges['yellow'] = str(yellow)
        
        # Create test index entry
        test_index_entry = {
            'test_index_id': map_test_name_to_code(test_param_name),
            'unit': unit,
            'order': int(order),
            'range_age': 'adult',
            'ranges': ranges
        }
        
        test_lists[stt]['test_indices'].append(test_index_entry)
    
    # Convert to list and sort test indices by order
    final_test_lists = []
    for stt in sorted(test_lists.keys()):
        test_list = test_lists[stt]
        # Sort test indices by order
        test_list['test_indices'].sort(key=lambda x: x['order'])
        final_test_lists.append(test_list)
    
    # Write to CSV
    print("Writing test_lists.csv...")
    with open('test_lists.csv', 'w', encoding='utf-8', newline='') as f:
        f.write('test_list_name,description,sample_type_code,test_indices_json\n')
        
        for test_list in final_test_lists:
            test_indices_json = json.dumps(test_list['test_indices'], ensure_ascii=False, separators=(',', ':'))
            # Escape quotes for CSV
            test_indices_json = test_indices_json.replace('"', '""')
            
            f.write(f'"{test_list["test_list_name"]}","{test_list["description"]}",{test_list["sample_type_code"]},"{test_indices_json}"\n')
    
    print(f"Generated {len(final_test_lists)} test lists")
    for test_list in final_test_lists:
        print(f"- {test_list['test_list_name']}: {len(test_list['test_indices'])} test indices")

if __name__ == "__main__":
    main()
