import {
  Flex,
  Box,
  FormControl,
  FormLabel,
  Input,
  Checkbox,
  Stack,
  Button,
  Heading,
  Text,
  useColorModeValue,
  useToast,
  InputGroup,
  InputRightElement,
  IconButton,
} from '@chakra-ui/react'
import { useState } from 'react'
import { FiEye, FiEyeOff } from 'react-icons/fi'
import { useNavigate } from 'react-router-dom'
import { authAPI } from '../services/api'
import { useAuthStore } from '../store/authStore'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const toast = useToast()
  const { setAuth } = useAuthStore()

  const handleSubmit = async () => {
    if (!username || !password) {
      toast({
        title: '请输入用户名和密码',
        status: 'warning',
        duration: 2000,
        isClosable: true,
      })
      return
    }

    setLoading(true)
    try {
      const response = await authAPI.login({ username, password })
      setAuth(response.data.token, response.data.user)
      toast({
        title: '登录成功',
        status: 'success',
        duration: 2000,
        isClosable: true,
      })
      navigate('/')
    } catch (error: any) {
      toast({
        title: '登录失败',
        description: error.response?.data?.message || '请检查用户名和密码',
        status: 'error',
        duration: 3000,
        isClosable: true,
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Flex
      minH={'100vh'}
      align={'center'}
      justify={'center'}
      bg={useColorModeValue('gray.50', 'gray.800')}
    >
      <Stack spacing={8} mx={'auto'} maxW={'lg'} py={12} px={6}>
        <Stack align={'center'}>
          <Heading fontSize={'4xl'} color="brand.500">
            设备维保管理系统
          </Heading>
          <Text fontSize={'lg'} color={'gray.600'}>
            请登录您的账户
          </Text>
        </Stack>
        <Box
          rounded={'lg'}
          bg={useColorModeValue('white', 'gray.700')}
          boxShadow={'lg'}
          p={8}
        >
          <Stack spacing={4}>
            <FormControl id="username">
              <FormLabel>用户名</FormLabel>
              <Input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="请输入用户名"
                onKeyPress={(e) => e.key === 'Enter' && handleSubmit()}
              />
            </FormControl>
            <FormControl id="password">
              <FormLabel>密码</FormLabel>
              <InputGroup>
                <Input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="请输入密码"
                  onKeyPress={(e) => e.key === 'Enter' && handleSubmit()}
                />
                <InputRightElement>
                  <IconButton
                    aria-label={showPassword ? '隐藏密码' : '显示密码'}
                    icon={showPassword ? <FiEyeOff /> : <FiEye />}
                    variant="ghost"
                    onClick={() => setShowPassword(!showPassword)}
                  />
                </InputRightElement>
              </InputGroup>
            </FormControl>
            <Stack spacing={10}>
              <Stack
                direction={{ base: 'column', sm: 'row' }}
                align={'start'}
                justify={'space-between'}
              >
                <Checkbox>记住我</Checkbox>
              </Stack>
              <Button
                bg={'brand.500'}
                color={'white'}
                _hover={{
                  bg: 'brand.600',
                }}
                onClick={handleSubmit}
                isLoading={loading}
              >
                登录
              </Button>
            </Stack>
            <Text fontSize="sm" color="gray.500" textAlign="center">
              演示账号: admin / 123456
            </Text>
          </Stack>
        </Box>
      </Stack>
    </Flex>
  )
}
