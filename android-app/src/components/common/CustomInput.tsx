import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, TextInputProps, Pressable, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface CustomInputProps extends TextInputProps {
  label?: string;
  iconName?: React.ComponentProps<typeof Ionicons>['name']; // Nombre del icono de Ionicons
  error?: string;
  secureTextEntry?: boolean;
  containerStyle?: ViewStyle;
}

export const CustomInput: React.FC<CustomInputProps> = ({
  label,
  iconName,
  error,
  secureTextEntry = false,
  containerStyle,
  style,
  ...props
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  return (
    <View style={[styles.container, containerStyle]}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View
        style={[
          styles.inputContainer,
          isFocused && styles.focusedBorder,
          !!error && styles.errorBorder,
          style,
        ]}
      >
        {iconName && (
          <Ionicons
            name={iconName as any}
            size={20}
            color={error ? '#ef4444' : isFocused ? '#10b981' : '#64748b'}
            style={styles.icon}
          />
        )}
        <TextInput
          style={styles.input}
          placeholderTextColor="#64748b"
          secureTextEntry={secureTextEntry && !isPasswordVisible}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          {...props}
        />
        {secureTextEntry && (
          <Pressable onPress={() => setIsPasswordVisible(!isPasswordVisible)} style={styles.eyeButton}>
            <Ionicons
              name={isPasswordVisible ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color="#64748b"
            />
          </Pressable>
        )}
      </View>
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
    width: '100%',
  },
  label: {
    fontSize: 14,
    color: '#94a3b8', // Slate-400
    marginBottom: 6,
    fontWeight: '500',
  },
  inputContainer: {
    height: 50,
    backgroundColor: '#1e293b', // Slate-800
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#334155', // Slate-700
  },
  focusedBorder: {
    borderColor: '#10b981', // Emerald-500
  },
  errorBorder: {
    borderColor: '#ef4444', // Red-500
  },
  icon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: '100%',
    color: '#f8fafc', // Slate-50
    fontSize: 15,
  },
  eyeButton: {
    padding: 4,
  },
  errorText: {
    color: '#ef4444',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
});
