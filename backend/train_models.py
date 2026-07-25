import os
import joblib
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.preprocessing import OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.model_selection import train_test_split
from synthetic_data import generate_datasets

def train_and_save_models():
    os.makedirs("models", exist_ok=True)
    if not os.path.exists("data/pnr_historical_dataset.csv") or not os.path.exists("data/train_delay_dataset.csv"):
        generate_datasets()
        
    print("[TRAINING] Training Waiting List Random Forest Classifier...")
    df_wl = pd.read_csv("data/pnr_historical_dataset.csv")
    X_wl = df_wl[['train_number', 'class_type', 'quota', 'waiting_number', 'month', 'day_of_week', 'is_festival', 'user_intent_confirm']]
    y_wl = df_wl['confirmed']
    
    categorical_features_wl = ['class_type', 'quota']
    numerical_features_wl = ['train_number', 'waiting_number', 'month', 'day_of_week', 'is_festival', 'user_intent_confirm']
    
    preprocessor_wl = ColumnTransformer(
        transformers=[
            ('cat', OneHotEncoder(handle_unknown='ignore'), categorical_features_wl),
            ('num', 'passthrough', numerical_features_wl)
        ]
    )
    
    wl_model = Pipeline(steps=[
        ('preprocessor', preprocessor_wl),
        ('classifier', RandomForestClassifier(n_estimators=100, random_state=42, max_depth=12))
    ])
    
    X_train_wl, X_test_wl, y_train_wl, y_test_wl = train_test_split(X_wl, y_wl, test_size=0.2, random_state=42)
    wl_model.fit(X_train_wl, y_train_wl)
    score_wl = wl_model.score(X_test_wl, y_test_wl)
    print(f"[ACCURACY] WL Model Accuracy: {score_wl * 100:.2f}%")
    joblib.dump(wl_model, "models/wl_model.pkl")
    
    print("[TRAINING] Training Train Delay Random Forest Regressor...")
    df_delay = pd.read_csv("data/train_delay_dataset.csv")
    X_delay = df_delay[['train_number', 'source', 'destination', 'month', 'day_of_week', 'is_winter_fog']]
    y_delay = df_delay['delay_minutes']
    
    categorical_features_delay = ['source', 'destination']
    numerical_features_delay = ['train_number', 'month', 'day_of_week', 'is_winter_fog']
    
    preprocessor_delay = ColumnTransformer(
        transformers=[
            ('cat', OneHotEncoder(handle_unknown='ignore'), categorical_features_delay),
            ('num', 'passthrough', numerical_features_delay)
        ]
    )
    
    delay_model = Pipeline(steps=[
        ('preprocessor', preprocessor_delay),
        ('regressor', RandomForestRegressor(n_estimators=100, random_state=42, max_depth=12))
    ])
    
    X_train_d, X_test_d, y_train_d, y_test_d = train_test_split(X_delay, y_delay, test_size=0.2, random_state=42)
    delay_model.fit(X_train_d, y_train_d)
    r2_score = delay_model.score(X_test_d, y_test_d)
    print(f"[METRIC] Delay Model R2 Score: {r2_score:.2f}")
    joblib.dump(delay_model, "models/delay_model.pkl")
    print("[SUCCESS] Successfully saved trained ML models in models/")

if __name__ == "__main__":
    train_and_save_models()
