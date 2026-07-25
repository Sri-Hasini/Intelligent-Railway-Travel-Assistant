import numpy as np
import pandas as pd
import os

def generate_datasets():
    np.random.seed(42)
    os.makedirs("data", exist_ok=True)
    
    # 1. Generate PNR Waiting List dataset for Random Forest Classifier
    n_pnr_samples = 3000
    train_numbers = [12728, 12727, 17248, 12760, 12759, 12805, 12806, 12711, 12712]
    class_types = ['1A', '2A', '3A', 'SL', 'CC', '3E']
    quotas = ['GN', 'TQ', 'PT', 'LD']
    months = list(range(1, 13))
    days_of_week = list(range(0, 7))
    
    data_wl = []
    for _ in range(n_pnr_samples):
        train = np.random.choice(train_numbers)
        cls = np.random.choice(class_types)
        quota = np.random.choice(quotas)
        month = np.random.choice(months)
        dow = np.random.choice(days_of_week)
        is_festival = 1 if month in [1, 10, 11, 12] else 0
        
        # WL number ranges based on class
        if cls in ['1A', '2A']:
            wl_num = np.random.randint(1, 30)
        elif cls == '3A':
            wl_num = np.random.randint(1, 80)
        else: # SL
            wl_num = np.random.randint(1, 180)
            
        intent_confirm = np.random.choice([0, 1], p=[0.3, 0.7])
        
        base_score = 100 - (wl_num * 0.8) - (20 if is_festival else 0) - (15 if quota == 'TQ' else 0) + (10 if intent_confirm else 0)
        prob = 1 / (1 + np.exp(-(base_score - 40) / 15))
        confirmed = 1 if np.random.rand() < prob else 0
        
        data_wl.append({
            'train_number': train,
            'class_type': cls,
            'quota': quota,
            'waiting_number': wl_num,
            'month': month,
            'day_of_week': dow,
            'is_festival': is_festival,
            'user_intent_confirm': intent_confirm,
            'confirmed': confirmed
        })
        
    df_wl = pd.DataFrame(data_wl)
    df_wl.to_csv("data/pnr_historical_dataset.csv", index=False)
    print("[SUCCESS] Created PNR WL dataset (data/pnr_historical_dataset.csv)")
    
    # 2. Generate Train Delay dataset for Random Forest Regressor
    n_delay_samples = 4000
    data_delay = []
    
    routes = [
        ("Nandyal", "Guntur"),
        ("Guntur", "Rajahmundry"),
        ("Vijayawada", "Visakhapatnam"),
        ("Hyderabad", "Vijayawada"),
        ("Tirupati", "Guntur")
    ]
    
    for _ in range(n_delay_samples):
        train = np.random.choice(train_numbers)
        src, dest = routes[np.random.randint(0, len(routes))]
        month = np.random.choice(months)
        dow = np.random.choice(days_of_week)
        is_winter = 1 if month in [12, 1] else 0
        
        base_delay = np.random.exponential(scale=18)
        if is_winter:
            base_delay += np.random.uniform(20, 60)
        if dow in [5, 6]:
            base_delay += np.random.uniform(5, 15)
            
        delay_minutes = int(max(0, base_delay))
        
        data_delay.append({
            'train_number': train,
            'source': src,
            'destination': dest,
            'month': month,
            'day_of_week': dow,
            'is_winter_fog': is_winter,
            'delay_minutes': delay_minutes
        })
        
    df_delay = pd.DataFrame(data_delay)
    df_delay.to_csv("data/train_delay_dataset.csv", index=False)
    print("[SUCCESS] Created Train Delay dataset (data/train_delay_dataset.csv)")

if __name__ == "__main__":
    generate_datasets()
